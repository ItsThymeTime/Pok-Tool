# Phase 0 — Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Set up the PokéTool repo so later phases have everything they need:
- the dataset linked as a submodule
- a React app with an empty Pokédex-themed shell
- a rules module with every game number as a named variable
- a validated data build
- nightly data-update and (dormant) deploy workflows

**Architecture:**
- **Data build.** A Node build script (`scripts/build-data.ts`) reads `Pokerole-Data/v3.0`, validates it with zod, and writes compact JSON plus reverse indexes to `public/data/`. That folder is gitignored and rebuilt every build.
- **App.** A Vite + React + TypeScript app with a hash router renders the device shell.
- **Rules.** All game rule values live in `src/rules/`. A lint rule blocks numeric literals in game-logic code (`src/game/**`).

**Tech Stack:** Node ≥ 22, Vite, React 19, TypeScript, react-router (hash router), zod, tsx, Vitest + Testing Library + jsdom, ESLint (flat config, typescript-eslint) + Prettier, `yaml` (for workflow tests), GitHub Actions.

**Spec:** [docs/superpowers/specs/2026-12-10-poketool-roadmap-design.md](../specs/2026-12-10-poketool-roadmap-design.md) (§2, §4, §5, Phase 0)

## Global Constraints

- **Corebook PDF:** never committed. It's gitignored by name: `EN_Pokerole Corebook v3.pdf`.
- **Colton's README edit:** `README.md` has an uncommitted change by Colton. Never stage it, never use `git add -A` or `git add .`, and always stage exact paths.
- **Dataset:** the `Pokerole-Data` git submodule tracks `https://github.com/Pokerole-Software-Development/Pokerole-Data.git`. Read only `v3.0/`.
- **No magic numbers:** every game rule value is a named, exported constant in `src/rules/`, with a comment citing its corebook page. Game-logic code (`src/game/**`) may not contain numeric literals other than `0`, `1` and `-1`; ESLint enforces this.
- **Rank order:** exactly `Starter, Rookie, Standard, Advanced, Expert, Ace, Master, Champion`.
- **Keys:** the dataset's `_id` is the unique key for every record. `DexID` is **not** unique; both Oinkologne forms share `0916`.
- **Name matching:** learnset, evolution and ability references are matched on normalized names: lowercase, accents stripped, whitespace collapsed. This resolves `FIre Blast` → `Fire Blast` and `Flabebe` → `Flabébé`.
- **Hosting:** GitHub Pages with base path `/Pok-Tool/`. The deploy job runs only when the repo variable `PAGES_ENABLED` is `'true'`. Colton sets it when the repo goes public.
- **Branch:** work on branch `phase-0-foundation`, never directly on `main`.

## Review Focus

1. **Upstream adds fields or records.** Extra unknown fields must pass validation; only missing or mistyped *required* fields fail. *Test in Task 4.*
2. **Malformed upstream file** (bad JSON, BOM). The build must fail with that file's path in the error, not a bare parse error. *Test in Task 4.*
3. **Names with odd characters.** File names with `'` or `%` (`Farfetch'd`, `Zygarde 10%`) must produce URL-safe, collision-free detail file names. *Test in Task 5.*
4. **Evolution data that loops or is listed twice.** Megas link back to their base; the same edge is often listed on both Pokémon. The family builder must terminate, de-duplicate edges, and put megas in the base's family. *Test in Task 6.*
5. **Windows vs Linux paths.** The build runs on Colton's Windows machine and on Ubuntu CI. All paths go through `node:path`, and the integration test runs the real dataset. *Test in Task 7.*

---

### Task 1: Repo housekeeping and dataset submodule

**Files:**
- Create: `.gitignore`, `.gitmodules` (via git)
- Commit: `docs/superpowers/specs/2026-12-10-poketool-roadmap-design.md`, this plan

- [ ] **Step 1: Branch.** `git checkout -b phase-0-foundation`

- [ ] **Step 2: Confirm the existing clone has no local work before removing it.**
  - Run: `git -C Pokerole-Data status --porcelain && git -C Pokerole-Data log origin/master..master --oneline`
  - Expected: both empty. **If either prints anything, stop and ask Colton.**

- [ ] **Step 3: Replace the clone with a submodule.**
  - Delete the `Pokerole-Data` folder. Run `git submodule add https://github.com/Pokerole-Software-Development/Pokerole-Data.git Pokerole-Data`.
  - Expected: `.gitmodules` exists and `git submodule status` shows one entry.

- [ ] **Step 4: Write `.gitignore`.** Entries:
  - `node_modules/`
  - `dist/`
  - `public/data/`
  - `coverage/`
  - `*.local`
  - `.DS_Store`
  - `EN_Pokerole Corebook v3.pdf`

- [ ] **Step 5: Verify.**
  - Run: `git status --short`
  - Expected: the PDF is not listed and `README.md` shows as ` M` (untouched).

- [ ] **Step 6: Commit.**
  ```bash
  git add .gitignore .gitmodules Pokerole-Data docs/superpowers
  git commit -m "chore: add Pokerole-Data submodule, gitignore, roadmap and Phase 0 plan"
  ```

### Task 2: Scaffold the app and tooling

**Files:**
- Create: `package.json`, `tsconfig*.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/test/setup.ts`, `eslint.config.js`, `.prettierrc`, `CLAUDE.md`
- Test: `src/App.test.tsx`

**Interfaces:**
- Produces:
  - `npm run dev`
  - `npm run build` (= `npm run build:data && tsc -b && vite build`)
  - `npm run build:data` (= `tsx scripts/build-data.ts`; a stub until Task 7 that only creates `public/data/`)
  - `npm test` (= `vitest run`)
  - `npm run lint`
  - `npm run format`
  - `App` default export from `src/App.tsx`

- [ ] **Step 1: Scaffold.**
  - Run `npm create vite@latest poketool-tmp -- --template react-ts` in the scratchpad.
  - Copy its files (not `node_modules`, not its `README.md` or `.gitignore`) into the repo root, then delete the temp folder.

- [ ] **Step 2: Install dev tools.**
  ```bash
  npm i react-router zod
  npm i -D vitest @vitest/coverage-v8 jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event tsx yaml prettier eslint-config-prettier
  ```

- [ ] **Step 3: Configure.**
  - `vite.config.ts`: `base: '/Pok-Tool/'`, plus a Vitest `test` block with `environment: 'jsdom'` and `setupFiles: ['src/test/setup.ts']` (setup imports `@testing-library/jest-dom/vitest`).
  - `package.json`: add `"engines": { "node": ">=22" }`.
  - Add the scripts from the Interfaces block.

- [ ] **Step 4: Write the failing test** `src/App.test.tsx`:
  ```tsx
  it('renders the PokéTool title', () => {
    render(<App />);
    expect(screen.getByText('PokéTool')).toBeInTheDocument();
  });
  ```

- [ ] **Step 5: Run it.**
  - Run: `npm test`
  - Expected: FAIL (the template App has no "PokéTool").

- [ ] **Step 6: Make it pass.** Replace the template `App` with a minimal component rendering `<h1>PokéTool</h1>`, and delete the template assets/CSS.

- [ ] **Step 7: Verify.**
  - Run: `npm test && npm run lint && npm run build`
  - Expected: all pass, and `dist/index.html` exists.

- [ ] **Step 8: Write `CLAUDE.md`.** Include:
  - the commands
  - the folder layout (`scripts/`, `src/rules/`, `src/game/`, `src/data/`, `public/data/` generated)
  - the no-magic-numbers rule
  - "never commit the corebook PDF"
  - "never stage README.md unless Colton asks"
  - the data quirks list from spec §2
  - "rules questions not answered by the dataset/README go to Colton"

- [ ] **Step 9: Commit.** Stage the scaffolded files by exact path plus `package-lock.json` and `CLAUDE.md`.
  ```bash
  git commit -m "chore: scaffold Vite React TS app with Vitest, ESLint, Prettier"
  ```

### Task 3: Rules module and the no-magic-numbers guard

**Files:**
- Create:
  - `src/rules/ranks.ts`
  - `src/rules/age.ts`
  - `src/rules/characters.ts`
  - `src/rules/dice.ts`
  - `src/rules/generator.ts`
  - `src/rules/index.ts`
  - `src/game/.gitkeep`
- Modify: `eslint.config.js`
- Test: `src/rules/rules.test.ts`, `src/rules/magic-numbers.test.ts`

**Interfaces:**
- Produces (all exported from `src/rules/index.ts`):
  - `RANKS` — `readonly ['Starter','Rookie','Standard','Advanced','Expert','Ace','Master','Champion']`
  - `type Rank = typeof RANKS[number]`
  - `rankIndex(rank: Rank): number`
  - `RANK_TABLE: Record<Rank, { attributePoints: number; socialPoints: number; skillPoints: number; skillLimit: number; maxTargets: number }>`
  - `HIGH_RANK_BONUS` — `{ ranks: Rank[]; extraSkillDice: number; derivedStatBonus: number }`
  - `CHAMPION_ATTRIBUTE_LIMIT_BONUS: number`
  - `AGE_GROUPS` — `readonly ['Child','Teen','Adult','Senior']`
  - `type AgeGroup = typeof AGE_GROUPS[number]`
  - `AGE_TABLE: Record<AgeGroup, { attributePoints: number; socialPoints: number }>`
  - `DEFAULT_TRAINER_RANK: Rank`
  - `DEFAULT_TRAINER_AGE: AgeGroup`
  - `HUMAN_BASE_HP`, `HUMAN_ATTRIBUTE_START`, `HUMAN_ATTRIBUTE_LIMIT`, `SOCIAL_ATTRIBUTE_START`, `SOCIAL_ATTRIBUTE_LIMIT`, `WILL_BONUS`, `MOVES_KNOWN_BONUS`, `STARTING_MONEY`, `STARTER_HAPPINESS`, `STARTER_LOYALTY`
  - `maxHp(baseHp: number, vitality: number): number`
  - `maxWill(insight: number): number`
  - `maxMovesKnown(insight: number): number`
  - `DIE_SIDES`, `SUCCESS_MIN_FACE`, `CRITICAL_FAILURE_MARGIN`
  - `LEGENDARY_RANK_OFFSET_BELOW`, `STANDARD_RANK_SPREAD`, `SUGGESTED_RANK_WEIGHT`, `ADJACENT_RANK_WEIGHT`

- [ ] **Step 1: Write the failing test** `src/rules/rules.test.ts`. It pins the corebook values transcribed for Colton's review:
  ```ts
  it('rank order', () => expect(RANKS).toEqual(['Starter','Rookie','Standard','Advanced','Expert','Ace','Master','Champion']));
  it('rank table matches corebook p.30–31, 41', () => {
    expect(RANK_TABLE.Starter).toEqual({ attributePoints: 0, socialPoints: 0, skillPoints: 5, skillLimit: 1, maxTargets: 1 });
    expect(RANK_TABLE.Rookie).toEqual({ attributePoints: 2, socialPoints: 2, skillPoints: 10, skillLimit: 2, maxTargets: 2 });
    expect(RANK_TABLE.Standard).toEqual({ attributePoints: 4, socialPoints: 4, skillPoints: 14, skillLimit: 3, maxTargets: 3 });
    expect(RANK_TABLE.Advanced).toEqual({ attributePoints: 6, socialPoints: 6, skillPoints: 17, skillLimit: 4, maxTargets: 4 });
    expect(RANK_TABLE.Expert).toEqual({ attributePoints: 8, socialPoints: 8, skillPoints: 19, skillLimit: 5, maxTargets: 5 });
    expect(RANK_TABLE.Ace).toEqual({ attributePoints: 10, socialPoints: 10, skillPoints: 20, skillLimit: 5, maxTargets: 6 });
    expect(RANK_TABLE.Master).toEqual({ attributePoints: 10, socialPoints: 10, skillPoints: 22, skillLimit: 5, maxTargets: 8 });
    expect(RANK_TABLE.Champion).toEqual({ attributePoints: 14, socialPoints: 14, skillPoints: 25, skillLimit: 5, maxTargets: 10 });
  });
  it('master/champion bonuses (p.31)', () => {
    expect(HIGH_RANK_BONUS).toEqual({ ranks: ['Master','Champion'], extraSkillDice: 2, derivedStatBonus: 3 });
    expect(CHAMPION_ATTRIBUTE_LIMIT_BONUS).toBe(2);
  });
  it('age table (p.41)', () => expect(AGE_TABLE).toEqual({
    Child: { attributePoints: 0, socialPoints: 0 }, Teen: { attributePoints: 2, socialPoints: 2 },
    Adult: { attributePoints: 4, socialPoints: 4 }, Senior: { attributePoints: 3, socialPoints: 6 } }));
  it('character constants (p.22–28, 42, 44–45)', () => {
    expect([HUMAN_BASE_HP, HUMAN_ATTRIBUTE_START, HUMAN_ATTRIBUTE_LIMIT, SOCIAL_ATTRIBUTE_START, SOCIAL_ATTRIBUTE_LIMIT]).toEqual([4, 1, 5, 1, 5]);
    expect([WILL_BONUS, MOVES_KNOWN_BONUS, STARTING_MONEY, STARTER_HAPPINESS, STARTER_LOYALTY]).toEqual([3, 3, 2000, 2, 2]);
    expect([DEFAULT_TRAINER_RANK, DEFAULT_TRAINER_AGE]).toEqual(['Rookie', 'Teen']);
  });
  it('formulas', () => {
    expect(maxHp(4, 3)).toBe(7);        // p.43 Chase
    expect(maxWill(1)).toBe(4);         // p.43 Chase
    expect(maxMovesKnown(2)).toBe(5);
  });
  it('dice (p.35)', () => expect([DIE_SIDES, SUCCESS_MIN_FACE, CRITICAL_FAILURE_MARGIN]).toEqual([6, 4, 3]));
  it('generator weights (spec Phase 4)', () => {
    expect([LEGENDARY_RANK_OFFSET_BELOW, STANDARD_RANK_SPREAD, SUGGESTED_RANK_WEIGHT, ADJACENT_RANK_WEIGHT]).toEqual([1, 1, 60, 20]);
  });
  ```

- [ ] **Step 2: Run it.**
  - Run: `npx vitest run src/rules`
  - Expected: FAIL (modules missing).

- [ ] **Step 3: Implement the rules files.**
  - Group values as the Interfaces block lists: ranks in `ranks.ts`, age in `age.ts`, character constants and formulas in `characters.ts`, dice in `dice.ts`, generator weights in `generator.ts`.
  - Each constant gets a `// Corebook p.NN` comment. `RANK_TABLE` is laid out as one row per rank so Colton can edit it at a glance.
  - Formulas are one-liners built from the named constants: `maxHp = baseHp + vitality`, `maxWill = insight + WILL_BONUS`, `maxMovesKnown = insight + MOVES_KNOWN_BONUS`.

- [ ] **Step 4: Run it.**
  - Run: `npx vitest run src/rules`
  - Expected: PASS

- [ ] **Step 5: Write the failing guard test** `src/rules/magic-numbers.test.ts`:
  ```ts
  it('flags numeric literals in src/game', async () => {
    const eslint = new ESLint();
    const [r] = await eslint.lintText('export const limit = 5;\n', { filePath: 'src/game/example.ts' });
    expect(r.messages.some(m => m.ruleId === '@typescript-eslint/no-magic-numbers')).toBe(true);
  });
  it('allows them in src/rules', async () => {
    const eslint = new ESLint();
    const [r] = await eslint.lintText('export const LIMIT = 5;\n', { filePath: 'src/rules/example.ts' });
    expect(r.messages.filter(m => m.ruleId === '@typescript-eslint/no-magic-numbers')).toHaveLength(0);
  });
  ```

- [ ] **Step 6: Run it.** Expected: the first test FAILS.

- [ ] **Step 7: Configure ESLint.**
  - In `eslint.config.js`, add a block for `files: ['src/game/**/*.{ts,tsx}']`.
  - Set `'@typescript-eslint/no-magic-numbers': ['error', { ignore: [0, 1, -1], ignoreArrayIndexes: true, ignoreEnums: true, ignoreReadonlyClassProperties: false, ignoreTypeIndexes: true }]`.
  - Exclude `**/*.test.*`.

- [ ] **Step 8: Verify.**
  - Run: `npm test && npm run lint`
  - Expected: PASS

- [ ] **Step 9: Commit.**
  ```bash
  git add src/rules src/game/.gitkeep eslint.config.js
  git commit -m "feat(rules): add named rule constants from corebook and no-magic-numbers guard"
  ```

### Task 4: Dataset schemas, loader and validation

**Files:**
- Create: `scripts/data/schemas.ts`, `scripts/data/load.ts`, `scripts/data/normalize.ts`
- Test: `scripts/data/load.test.ts`, `scripts/data/normalize.test.ts`, fixtures in `scripts/data/__fixtures__/v3.0/{Pokedex,Moves,Abilities,Items,Natures}/`

**Interfaces:**
- Produces:
  - zod schemas plus inferred types: `RawPokemon`, `RawEvolution`, `RawLearn`, `RawMove`, `RawAbility`, `RawItem`, `RawNature`.
    - Fields exactly per `Pokerole-Data/DDL.md`, using `.passthrough()`.
    - Optional/"Remove" fields are `.optional()`; empty-string fields are `z.string()`.
    - `RawMove` keeps `Attributes`/`AddedEffects` as `z.unknown()`.
  - `type Dataset = { pokemon: RawPokemon[]; moves: RawMove[]; abilities: RawAbility[]; items: RawItem[]; natures: RawNature[] }`
  - `loadDataset(root: string): Dataset`
    - `root` is the `v3.0` folder.
    - Throws a `DatasetError` whose message includes the offending file path, for unparseable JSON and for schema failures.
    - Strips a UTF-8 BOM before parsing.
  - `normalizeName(name: string): string` — NFD, strip combining marks, lowercase, trim, collapse whitespace.

- [ ] **Step 1: Write fixtures.**
  - Copy these real files into the fixture tree: Pokédex `Charcadet`, `Armarouge`, `Ceruledge`, `Abomasnow`, `Abomasnow (Mega Form)`, `Snover`, `Flabébé`, `Floette`, `Farfetch'd`, `Oinkologne (Male Form)`, `Oinkologne (Female Form)`.
  - Add the moves and abilities those reference (any missing ones may be trimmed from the copied learnsets), plus one item and one nature.

- [ ] **Step 2: Write failing tests.**
  ```ts
  it('loads every fixture record', () => { const d = loadDataset(FIXTURES); expect(d.pokemon).toHaveLength(11); });
  it('accepts unknown extra fields', () => { /* tmp copy with {"NewField":1} added to Charcadet */ expect(() => loadDataset(tmp)).not.toThrow(); });
  it('rejects a missing required field, naming the file', () => { /* tmp copy with BaseHP deleted */ expect(() => loadDataset(tmp)).toThrow(/Charcadet\.json/); });
  it('rejects malformed JSON, naming the file', () => { /* tmp copy with truncated JSON */ expect(() => loadDataset(tmp)).toThrow(/Charcadet\.json/); });
  it('tolerates a BOM', () => { /* tmp copy prefixed with ﻿ */ expect(() => loadDataset(tmp)).not.toThrow(); });
  it('normalizes names', () => {
    expect(normalizeName('FIre Blast')).toBe(normalizeName('Fire Blast'));
    expect(normalizeName('Flabebe')).toBe(normalizeName('Flabébé'));
  });
  ```
  Temp copies go under `os.tmpdir()` via `fs.mkdtempSync`.

- [ ] **Step 3: Run.**
  - Run: `npx vitest run scripts/data`
  - Expected: FAIL

- [ ] **Step 4: Implement** `schemas.ts`, `load.ts` and `normalize.ts`. Read files with `fs.readdirSync` + `path.join`, and sort by file name so output is deterministic.

- [ ] **Step 5: Run.**
  - Run: `npx vitest run scripts/data`
  - Expected: PASS

- [ ] **Step 6: Commit.**
  ```bash
  git add scripts/data
  git commit -m "feat(data): dataset schemas, loader with file-named errors"
  ```

### Task 5: Indexes: search summaries, move learners, ability holders

**Files:**
- Create: `scripts/data/indexes.ts`, `src/data/types.ts`
- Test: `scripts/data/indexes.test.ts`

**Interfaces:**
- Consumes: `Dataset`, `normalizeName` (Task 4); `Rank` (Task 3)
- Produces in `src/data/types.ts` (shared by the build and the app):
  - `PokemonSummary = { id: string; file: string; dexId: string; number: number; name: string; types: string[]; suggestedRank: Rank; legendary: boolean; goodStarter: boolean; isMega: boolean; image: string }`
  - `MoveLearner = { pokemonId: string; rank: Rank }`
  - `AbilityHolder = { pokemonId: string; slot: 'ability1' | 'ability2' | 'hidden' | 'event' }`
  - `BuildWarning = { kind: 'unknown-move' | 'unknown-ability' | 'unknown-evolution-target'; from: string; ref: string }`
- Produces in `scripts/data/indexes.ts`:
  - `fileSlug(id: string): string` — every character outside `[a-z0-9-]` becomes `-`
  - `isMega(p: RawPokemon): boolean` — true iff `Evolutions` has an entry with `From` set and `Kind === 'Mega'`. Name matching is not used, because `Meganium` and `Yanmega` contain "mega".
  - `buildSummaries(d: Dataset): PokemonSummary[]` — sorted by `number`, then `dexId`, then `name`. Throws if two ids produce the same `file`.
  - `buildMoveLearners(d: Dataset): { learners: Record<string /* move _id */, MoveLearner[]>; warnings: BuildWarning[] }`
  - `buildAbilityHolders(d: Dataset): { holders: Record<string /* ability _id */, AbilityHolder[]>; warnings: BuildWarning[] }`

- [ ] **Step 1: Write failing tests** (against Task 4 fixtures):
  ```ts
  it('marks megas by evolution data, not name', () => { expect(isMega(byName('Abomasnow (Mega Form)'))).toBe(true); expect(isMega(byName('Abomasnow'))).toBe(false); });
  it('keeps both Oinkologne forms despite shared DexID', () => expect(summaries.filter(s => s.dexId === '0916')).toHaveLength(2));
  it('makes URL-safe unique file slugs', () => { expect(fileSlug("farfetch'd")).toBe('farfetch-d'); expect(fileSlug('zygarde-10%')).toMatch(/^[a-z0-9-]+$/); });
  it('throws on slug collision', () => expect(() => buildSummaries(withIds(['a-b', 'a.b']))).toThrow(/a-b/));
  it('lists learners with rank', () => expect(learners['ember']).toContainEqual({ pokemonId: 'charcadet', rank: 'Starter' }));
  it('resolves misspelled learnset names case-insensitively', () => { /* fixture learnset entry "FIre Blast" resolves to fire-blast */ });
  it('warns, not throws, on unknown moves', () => expect(warnings).toContainEqual({ kind: 'unknown-move', from: 'charcadet', ref: 'Any Move' }));
  it('records ability slots', () => expect(holders['flash-fire']).toContainEqual({ pokemonId: 'charcadet', slot: 'ability1' }));
  ```
  - To exercise the last three, add `{"Learned":"Starter","Name":"FIre Blast"}` and `{"Learned":"Ace","Name":"Any Move"}` to the fixture Charcadet learnset. Include `Fire Blast` in the fixture moves.

- [ ] **Step 2: Run.**
  - Run: `npx vitest run scripts/data/indexes`
  - Expected: FAIL

- [ ] **Step 3: Implement.** Resolve names through a `Map<normalizedName, _id>`. Skip empty ability strings.

- [ ] **Step 4: Run.**
  - Run: `npx vitest run scripts/data/indexes`
  - Expected: PASS

- [ ] **Step 5: Commit.**
  ```bash
  git add scripts/data/indexes.ts scripts/data/indexes.test.ts scripts/data/__fixtures__ src/data/types.ts
  git commit -m "feat(data): summaries, move-learner and ability-holder indexes"
  ```

### Task 6: Evolution families

**Files:**
- Create: `scripts/data/evolutions.ts`
- Modify: `src/data/types.ts`
- Test: `scripts/data/evolutions.test.ts`

**Interfaces:**
- Consumes: `Dataset`, `normalizeName`, `BuildWarning`
- Produces:
  - `EvolutionEdge = { from: string; to: string; kind: string; speed?: string; item?: string; stat?: string; value?: string; special?: string }` (ids, not names)
  - `EvolutionFamily = { id: string; roots: string[]; members: string[]; edges: EvolutionEdge[] }`
  - `buildEvolutionFamilies(d: Dataset): { families: EvolutionFamily[]; familyOf: Record<string, string>; warnings: BuildWarning[] }`

Algorithm:
1. Collect directed edges from every `To` (self → target) and `From` (source → self).
2. De-duplicate on `(from, to)`, merging fields. Where both sides give a value, keep the `To` side's.
3. Families are connected components of the undirected graph, found by iterative BFS with a visited set, so cycles can't loop.
4. `roots` are members with no incoming edge, sorted.
5. Family `id` is its alphabetically first root. A Pokémon with no edges is a one-member family.
6. An unresolved name becomes a `unknown-evolution-target` warning, and the edge is dropped.

- [ ] **Step 1: Write failing tests** (fixtures):
  ```ts
  it('branches', () => { const f = fam('charcadet'); expect(f.members.sort()).toEqual(['armarouge','ceruledge','charcadet']); expect(f.roots).toEqual(['charcadet']); });
  it('dedupes edges listed on both sides', () => expect(fam('snover').edges.filter(e => e.from==='snover' && e.to==='abomasnow')).toHaveLength(1));
  it('keeps level speed', () => expect(edge('snover','abomasnow').speed).toBeDefined());
  it('puts megas in the base family without looping', () => expect(familyOf[byName('Abomasnow (Mega Form)')._id]).toBe(familyOf[byName('Snover')._id]));
  it('resolves accent-less names', () => expect(familyOf[floetteId]).toBe(familyOf[flabebeId]));
  it('handles a two-node cycle', () => { /* synthetic dataset A To B, B To A */ expect(() => buildEvolutionFamilies(cyc)).not.toThrow(); });
  ```
  Use the actual `_id` values from the fixture files. The test file reads them through a `byName` helper.

- [ ] **Step 2: Run.** Expected: FAIL

- [ ] **Step 3: Implement** the algorithm above.

- [ ] **Step 4: Run.** Expected: PASS

- [ ] **Step 5: Commit.**
  ```bash
  git add scripts/data/evolutions.ts scripts/data/evolutions.test.ts src/data/types.ts
  git commit -m "feat(data): evolution family builder"
  ```

### Task 7: The `build-data` command

**Files:**
- Create: `scripts/build-data.ts`, `scripts/data/write.ts`
- Test: `scripts/build-data.test.ts`

**Interfaces:**
- Consumes: Tasks 4–6.
- Produces (in `public/data/`; the app fetches these from Phase 1 on):
  - `meta.json` — `{ datasetSha: string; builtAt: string; counts: { pokemon: number; moves: number; abilities: number; items: number; natures: number }; warnings: BuildWarning[] }`
  - `pokemon-index.json` — `PokemonSummary[]`
  - `pokemon/<file>.json` — full `RawPokemon` plus `familyId`, one file per Pokémon
  - `moves.json` — `RawMove[]` **without** `Attributes`/`AddedEffects`, which are Foundry-only per DDL
  - `abilities.json`, `items.json`, `natures.json`
  - `move-learners.json`, `ability-holders.json`, `evolutions.json` — `{ families, familyOf }`
- Produces (functions):
  - `buildData(opts: { datasetRoot: string; outDir: string; datasetSha: string }): { warnings: BuildWarning[] }`, which throws on any `DatasetError`
  - CLI `scripts/build-data.ts`:
    - root `Pokerole-Data/v3.0`, out `public/data`
    - sha from `git -C Pokerole-Data rev-parse HEAD`
    - prints warnings, exits 1 on error

- [ ] **Step 1: Write failing tests.**
  ```ts
  it('writes all outputs from fixtures', () => { buildData({ datasetRoot: FIXTURES, outDir: tmp, datasetSha: 'abc' }); for (const f of ['meta.json','pokemon-index.json','moves.json','abilities.json','items.json','natures.json','move-learners.json','ability-holders.json','evolutions.json']) expect(fs.existsSync(path.join(tmp, f))).toBe(true); });
  it('strips Foundry fields from moves', () => expect(readJson(tmp,'moves.json')[0]).not.toHaveProperty('AddedEffects'));
  it('writes one detail file per pokemon', () => expect(fs.readdirSync(path.join(tmp,'pokemon'))).toHaveLength(11));
  it('builds the real dataset', () => { // integration; dataset grows upstream, so lower bounds only
    const { warnings } = buildData({ datasetRoot: 'Pokerole-Data/v3.0', outDir: tmp2, datasetSha: 'test' });
    const meta = readJson(tmp2,'meta.json');
    expect(meta.counts.pokemon).toBeGreaterThanOrEqual(1200); expect(meta.counts.moves).toBeGreaterThanOrEqual(892);
    expect(warnings.some(w => w.ref === 'FIre Blast')).toBe(false);
    expect(readJson(tmp2,'pokemon-index.json').filter((p: PokemonSummary) => p.isMega).length).toBeGreaterThanOrEqual(48);
  });
  ```

- [ ] **Step 2: Run.**
  - Run: `npx vitest run scripts/build-data`
  - Expected: FAIL

- [ ] **Step 3: Implement** `write.ts` (clear `outDir`, write minified JSON, create folders) and `build-data.ts`. Replace the Task 2 stub.

- [ ] **Step 4: Verify.**
  - Run: `npm test && npm run build:data`
  - Expected:
    - tests pass
    - CLI prints `Built 1200+ pokemon …` and warnings for `Strength` and `Any Move` only
    - `public/data/meta.json` exists

- [ ] **Step 5: Commit.**
  ```bash
  git add scripts/build-data.ts scripts/data/write.ts scripts/build-data.test.ts package.json
  git commit -m "feat(data): build-data command emitting app data and indexes"
  ```

### Task 8: Theme mockups — **stop for Colton's approval**

**Files:**
- Create: `docs/mockups/device-shell.html`, `docs/mockups/dex-entry.html`, `docs/mockups/box-screen.html`

Each mockup is a standalone HTML file with inline CSS, openable in a browser. Sprites load from the dataset's raw GitHub URLs pinned to the submodule SHA.
- **Device shell:** red device frame, blue lens and status lights in the header, recessed screen panel, nav buttons `Dex · Box · Dice · GM`, and a closed dice-drawer tab.
- **Dex entry:** Charcadet with real data (spec §5 scan-result layout), with type badges in standard type colors.
- **Box screen:**
  - trainer card at the top
  - party column on the left (sprite, nickname, rank badge, gender)
  - right side: `◀ Box 1 ▶` header, a 6×5 grid, and "All Boxes" and "Search" buttons
  - follows the layout of Colton's screenshot
- Show desktop and phone widths side by side in each file.

- [ ] **Step 1: Build the three mockups.** Original design, no ripped official UI assets.

- [ ] **Step 2: Commit.**
  ```bash
  git add docs/mockups
  git commit -m "docs: Pokédex theme mockups for review"
  ```

- [ ] **Step 3: STOP.** Ask Colton to open the three files and approve or request changes. Iterate until Colton approves. Record Colton's decisions as a short "Approved theme" note at the top of `docs/mockups/device-shell.html`. **Task 9 does not start before approval.**

### Task 9: Design tokens and app shell

**Files:**
- Create:
  - `src/theme/tokens.css`
  - `src/theme/typeColors.ts`
  - `src/shell/DeviceShell.tsx`
  - `src/shell/DeviceShell.module.css`
  - `src/shell/NavBar.tsx`
  - `src/routes.tsx`
  - `src/screens/{DexScreen,BoxScreen,DiceScreen,GmScreen}.tsx` (placeholders)
- Modify: `src/App.tsx`, `src/main.tsx`
- Test: `src/shell/DeviceShell.test.tsx`, `src/theme/typeColors.test.ts`

**Interfaces:**
- Produces:
  - `TYPE_COLORS: Record<PokemonType, string>` for the 18 types: Bug, Dark, Dragon, Electric, Fairy, Fighting, Fire, Flying, Ghost, Grass, Ground, Ice, Normal, Poison, Psychic, Rock, Steel, Water
  - `type PokemonType`
  - `DeviceShell({ children })`
  - routes `#/dex`, `#/box`, `#/dice`, `#/gm`, with `#/` redirecting to `#/dex`
  - CSS custom properties in `tokens.css` taken from the approved mockups (shell colors, screen colors, fonts, spacing)

- [ ] **Step 1: Write failing tests.**
  ```tsx
  it('has a color for every type', () => expect(Object.keys(TYPE_COLORS).sort()).toEqual([...EIGHTEEN_TYPES].sort()));
  it('shows the four device buttons', () => { renderApp('#/'); for (const n of ['Dex','Box','Dice','GM']) expect(screen.getByRole('link', { name: n })).toBeInTheDocument(); });
  it('redirects / to Dex', () => { renderApp('#/'); expect(screen.getByRole('heading', { name: /Pokédex/ })).toBeInTheDocument(); });
  it('navigates to Box', async () => { renderApp('#/'); await userEvent.click(screen.getByRole('link', { name: 'Box' })); expect(screen.getByRole('heading', { name: /Box/ })).toBeInTheDocument(); });
  ```
  - `renderApp(hash)` sets `window.location.hash` and renders `<App />`.
  - Replace the Task 2 title test with a check that `DeviceShell` renders "PokéTool".

- [ ] **Step 2: Run.** Expected: FAIL

- [ ] **Step 3: Implement.**
  - Use `createHashRouter` from `react-router`.
  - Follow the approved mockups for the shell markup and CSS modules.
  - Placeholder screens show a heading and "Coming in Phase N".

- [ ] **Step 4: Verify.**
  - Run: `npm test && npm run lint && npm run build`, then `npm run preview`
  - Expected: all pass. The preview at `http://localhost:4173/Pok-Tool/` shows the shell, and the nav works at desktop and phone widths.

- [ ] **Step 5: Commit.**
  ```bash
  git add src
  git commit -m "feat(shell): Pokédex device shell, tokens, and routes"
  ```

### Task 10: GitHub Actions — nightly data update and dormant deploy

**Files:**
- Create: `.github/workflows/deploy.yml`, `.github/workflows/update-data.yml`
- Test: `scripts/workflows.test.ts`

**Interfaces:**
- `deploy.yml`:
  - triggers: `push` to `main`, `workflow_dispatch`, and `workflow_call` with input `ref` (string, default `''`)
  - job `deploy` has `if: vars.PAGES_ENABLED == 'true'` and `permissions: { contents: read, pages: write, id-token: write }`
  - steps:
    - `actions/checkout@v4` with `submodules: recursive` and `ref: ${{ inputs.ref || github.sha }}`
    - `actions/setup-node@v4` with `node-version: 22`, `cache: npm`
    - `npm ci`, `npm test`, `npm run build`
    - `actions/upload-pages-artifact@v3` (`path: dist`)
    - `actions/deploy-pages@v4`
- `update-data.yml`:
  - triggers: `schedule: cron '0 9 * * *'` and `workflow_dispatch`
  - job `update`:
    - `permissions: contents: write`
    - output `sha`, empty when there's no change
    - steps:
      1. checkout with submodules
      2. `git submodule update --remote Pokerole-Data`
      3. if `git diff --quiet`, set an empty output and stop
      4. otherwise `npm ci && npm test && npm run build`
      5. commit `chore(data): update Pokerole-Data to <short sha>` as `github-actions[bot]`, push, and set output `sha` to `git rev-parse HEAD`
  - job `deploy`:
    - `needs: update`
    - `if: needs.update.outputs.sha != ''`
    - `uses: ./.github/workflows/deploy.yml` with `ref: ${{ needs.update.outputs.sha }}`
    - `permissions: { contents: read, pages: write, id-token: write }`
  - Reason for this shape: pushes made with `GITHUB_TOKEN` don't trigger other workflows, so the update job calls the deploy job directly.

- [ ] **Step 1: Write failing tests** `scripts/workflows.test.ts`. Parse both files with `yaml`.
  ```ts
  it('deploy is gated on PAGES_ENABLED', () => expect(deploy.jobs.deploy.if).toContain("vars.PAGES_ENABLED == 'true'"));
  it('deploy checks out submodules', () => expect(stepWith(deploy, 'actions/checkout').with.submodules).toBe('recursive'));
  it('deploy is callable with a ref', () => expect(deploy.on.workflow_call.inputs.ref).toBeDefined());
  it('update runs nightly and by hand', () => { expect(update.on.schedule[0].cron).toBe('0 9 * * *'); expect(update.on).toHaveProperty('workflow_dispatch'); });
  it('update tests and builds before committing', () => { const run = runs(update.jobs.update); expect(run.indexOf('npm run build')).toBeLessThan(run.indexOf('git push')); expect(run).toContain('npm test'); });
  it('update calls deploy with the new sha', () => expect(update.jobs.deploy.uses).toBe('./.github/workflows/deploy.yml'));
  ```

- [ ] **Step 2: Run.**
  - Run: `npx vitest run scripts/workflows`
  - Expected: FAIL

- [ ] **Step 3: Write both workflows** per the Interfaces block.

- [ ] **Step 4: Run.**
  - Run: `npm test`
  - Expected: PASS

- [ ] **Step 5: Commit.**
  ```bash
  git add .github scripts/workflows.test.ts
  git commit -m "ci: nightly dataset update and PAGES_ENABLED-gated deploy"
  ```

- [ ] **Step 6: Document.** Add to `CLAUDE.md`: "Going live: make the repo public, set Pages source to GitHub Actions, set repo variable `PAGES_ENABLED=true`." Then commit.

### Task 11: Phase 0 exit check and rules review

- [ ] **Step 1: Run the full check.**
  - Run: `npm ci && npm test && npm run lint && npm run build`
  - Expected: all green. Build output shows only the `Strength` / `Any Move` warnings.

- [ ] **Step 2: Check the app.**
  - Run `npm run dev`.
  - Confirm the shell loads and all four nav buttons work.
  - Confirm `public/data/pokemon-index.json` has 1,200+ entries.

- [ ] **Step 3: Ask Colton to review the rules.**
  - Send Colton `src/rules/` as a short table: every constant, its value and its corebook page.
  - Ask Colton to confirm or correct each value.
  - Apply any corrections with the matching test updates, and commit them.

- [ ] **Step 4: Hand off.** Use superpowers:finishing-a-development-branch to merge or open a PR for `phase-0-foundation`.
