# Phase 1 — Pokédex Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The group can use the Dex at the table instead of the book: instant Pokémon/move/ability search, full Pokédex entries, and move/ability pages that list every Pokémon that learns or has them.

**Architecture:** The app fetches the JSON that `build:data` writes to `public/data/` (Phase 0). A small cached client returns one promise per file, and screens read them with React 19 `use()` inside a Suspense + error boundary. Search and evolution layout are pure functions in `src/dex/`, unit-tested apart from the UI. All Dex screens live under the `/dex` route, with tabs Pokémon · Moves · Abilities, and keep their search/filter state in the URL.

**Tech Stack:** React 19, react-router 8 (hash router), TypeScript, CSS modules, Vitest + Testing Library (jsdom). No new runtime dependencies: search is hand-rolled (≈1,200 names don't need a library).

**Spec:** `docs/superpowers/specs/2026-12-10-poketool-roadmap-design.md` (§4, §5, Phase 1).

## Global Constraints

- No magic numbers in rules: any rule value comes from `src/rules/`. Phase 1 needs only `RANKS` (`src/rules/ranks.ts`). UI tuning numbers (page size, typo tolerance) are named constants in the file that uses them.
- Use `_id` as the key for records; the Pokémon URL uses the summary's `file` (already URL-safe); move/ability URLs use `encodeURIComponent(_id)`.
- Book sprites everywhere, loaded from `https://raw.githubusercontent.com/Pokerole-Software-Development/Pokerole-Data/<datasetSha>/images/BookSprites/<Image>` with the sha from `meta.json`.
- Families' `roots` can be empty and families can contain cycles; never assume a single root.
- Move types include `Typeless` and `Varies` besides the 18 types.
- Unresolved learnset moves (Mew's `Any Move`) show as plain text, no link.
- Look follows the approved mockups `docs/mockups/device-shell.html` and `docs/mockups/dex-entry.html` (CSS in `scripts/mockups/generate-mockups.mjs`, lines 36–206): search bar, filter chips, sprite cards with circle backgrounds (circle drawn behind the image, never clipping it), scan window, name plate, panels, attribute dots, learnset rows, evolution arrows. Phone layout via the existing `@container (max-width: 600px)`.
- Never stage `README.md`; stage exact paths only. Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Work on branch `phase-1-pokedex`.

## Review Focus

1. **Back button after opening an entry** returns to the same search text, filters and scroll-free result list → state lives in URL search params (Task 3 test).
2. **Stale or mistyped URLs** (`#/dex/pokemon/nope`, `#/dex/moves/nope`, `#/dex/abilities/nope`) show a themed "No entry found" with a link back, not a crash (Tasks 5–7 tests).
3. **Data fetch failure** (offline at the table, 404) shows an error with a working Retry, not a blank screen (Task 3 test).
4. **Names with accents/punctuation**: searching `flabebe`, `farfetchd`, `farfetch'd` finds them; `Farfetch'd` (`farfetch-d`) and move ids like `curse_(non-ghost)` / `forest's-curse` round-trip through URLs (Tasks 2, 5, 6 tests).
5. **Odd evolution data**: families with no roots or cycles (Ogerpon, Palafin) and targets missing from the data (fixture Floette → Florges) render without hanging (Tasks 4–5 tests).

---

### Task 1: Data client, shared types and test harness

**Files:**
- Move: `scripts/data/normalize.ts` → `src/data/normalize.ts` (and `normalize.test.ts` with it); update imports in `scripts/data/indexes.ts`, `scripts/data/evolutions.ts`
- Create: `src/data/records.ts`, `src/data/client.ts`, `src/data/client.test.ts`, `src/test/fixtureData.ts`, `src/test/renderApp.tsx`, `tsconfig.test.json`
- Modify: `tsconfig.app.json` (exclude tests), `tsconfig.json` (reference `tsconfig.test.json`), `scripts/data/indexes.ts` + `scripts/data/indexes.test.ts` (dedupe learners), `src/shell/DeviceShell.test.tsx` (use the harness)

**Interfaces:**
- Produces (`src/data/records.ts`): `PokemonRecord = RawPokemon & { familyId: string }`, `MoveRecord = Omit<RawMove, 'Attributes' | 'AddedEffects'>`, `AbilityRecord = RawAbility` (type-only imports from `scripts/data/schemas.ts`), `DataMeta { datasetSha: string; builtAt: string; counts: Record<string, number>; warnings: BuildWarning[] }`, `EvolutionsFile { families: EvolutionFamily[]; familyOf: Record<string, string> }`.
- Produces (`src/data/client.ts`):
  - `loadJson<T>(file: string): Promise<T>` — fetches `${import.meta.env.BASE_URL}data/${file}`; one cached promise per file; a rejected promise is removed from the cache so the next call refetches; non-OK responses reject with `Error("Couldn't load <file> (<status>)")`.
  - `clearDataCache(): void`
  - `loadMeta()`, `loadPokemonIndex()` → `PokemonSummary[]`, `loadPokemon(file)` → `PokemonRecord` (file `pokemon/<file>.json`), `loadMoves()` → `MoveRecord[]`, `loadAbilities()` → `AbilityRecord[]`, `loadMoveLearners()` → `Record<string, MoveLearner[]>`, `loadAbilityHolders()` → `Record<string, AbilityHolder[]>`, `loadEvolutions()` → `EvolutionsFile`.
  - `spriteUrl(sha: string, image: string): string` per Global Constraints, `encodeURIComponent(image)`.
- Produces (`src/test/fixtureData.ts`): `useFixtureData(): { outDir: string }` — registers `beforeAll` (runs `buildData` on `copyFixtures()` into a temp dir with `datasetSha: 'testsha'`), `beforeEach` (stubs global `fetch` to serve files from that dir by the path after `/data/`, 404 otherwise), `afterEach` (`clearDataCache()`, `vi.unstubAllGlobals()`). Also `useRealData()`: same, building the real `Pokerole-Data/v3.0` once (timeout 60 s). `failNextFetch(status = 500)` makes the next fetch fail once.
- Produces (`src/test/renderApp.tsx`): `renderApp(hash: string)` (moved from `DeviceShell.test.tsx`).

- [ ] **Step 1: Type-check plumbing.** Tests need `node:` APIs that the app program must not see. `tsconfig.app.json` gets `"exclude": ["src/**/*.test.ts", "src/**/*.test.tsx", "src/test"]`; new `tsconfig.test.json` extends it with `"types": ["vite/client", "node"]`, its own `tsBuildInfoFile`, `"include": ["src/**/*.test.ts", "src/**/*.test.tsx", "src/test"]`, `"exclude": []`; add it to `tsconfig.json` references. Move `normalize.ts` and its test to `src/data/`, fix imports. Run: `npx tsc -b && npm test` → Expected: PASS (no behavior change).

- [ ] **Step 2: Failing test for learner dedupe** in `scripts/data/indexes.test.ts`: `it('lists a Pokémon once per rank even if its learnset repeats a move')` — a dataset where one Pokémon lists `Tackle` at `Starter` twice and at `Rookie` once; expect `learners.tackle` to equal `[{pokemonId, rank: 'Starter'}, {pokemonId, rank: 'Rookie'}]`. Run → Expected: FAIL (three entries). (Real data: Smeargle lists Sketch twice at Starter.)

- [ ] **Step 3: Dedupe** exact `(pokemonId, rank)` repeats in `buildMoveLearners`. Run → Expected: PASS.

- [ ] **Step 4: Failing client tests** in `src/data/client.test.ts` using `useFixtureData()`:
  - `loadPokemonIndex()` resolves to 11 summaries, the first being `snover`? No — sorted by number: first is `farfetch'd` (#83).
  - Two calls to `loadMoves()` return the same promise (`toBe`).
  - After `failNextFetch(404)`, `loadAbilities()` rejects with `/Couldn't load abilities.json \(404\)/`, and a second call resolves (cache dropped the failure).
  - `spriteUrl('abc', "farfetch'd.png")` equals `https://raw.githubusercontent.com/Pokerole-Software-Development/Pokerole-Data/abc/images/BookSprites/farfetch'd.png` with the `'` encoded as `encodeURIComponent` leaves it (it does not encode `'`), i.e. exactly `` `…/BookSprites/${encodeURIComponent("farfetch'd.png")}` ``.
  Run: `npx vitest run src/data` → Expected: FAIL (module not found).

- [ ] **Step 5: Implement** `records.ts`, `client.ts`, `fixtureData.ts`, `renderApp.tsx`. Run → Expected: PASS.

- [ ] **Step 6: Commit**
```bash
git add tsconfig.json tsconfig.app.json tsconfig.test.json src/data src/test scripts/data/indexes.ts scripts/data/indexes.test.ts scripts/data/evolutions.ts src/shell/DeviceShell.test.tsx
git rm --cached -q scripts/data/normalize.ts scripts/data/normalize.test.ts 2>/dev/null; git add -u scripts/data
git commit -m "feat(data): cached data client, record types and fixture test harness"
```

### Task 2: Search and filters

**Files:**
- Create: `src/dex/search.ts`, `src/dex/search.test.ts`

**Interfaces:**
- Consumes: `normalizeName` (`src/data/normalize.ts`), `PokemonSummary`, `Rank`.
- Produces:
  - `searchKey(s: string): string` — `normalizeName`, then `-`/`_` → space, drop every other character outside `[a-z0-9 ]`, collapse spaces, trim.
  - `rankByName<T>(items: T[], query: string, name: (t: T) => string): T[]`
  - `searchPokemon(index: PokemonSummary[], query: string): PokemonSummary[]`
  - `interface PokemonFilters { type?: string; rank?: Rank; legendary?: boolean; goodStarter?: boolean }`
  - `filterPokemon(index: PokemonSummary[], f: PokemonFilters): PokemonSummary[]`

`rankByName` algorithm (empty/blank query → `items` unchanged). With `q = searchKey(query)` and `n = searchKey(name)`, each item gets the first tier it meets; items meeting none are dropped; order is tier, then original order:
0 `n === q` · 1 `n.startsWith(q)` · 2 some word of `n` starts with `q` · 3 `n.includes(q)` · 4 fuzzy: `editDistance(q, n.slice(0, q.length)) <= allowedTypos(q.length)` or the same against any word of `n`. `allowedTypos`: `0` below `FUZZY_MIN_LENGTH = 4`, `1` below `FUZZY_TWO_TYPOS_LENGTH = 8`, else `2`. `editDistance` is plain Levenshtein.

`searchPokemon`: if the trimmed query matches `/^#?\d+$/`, number matches (`summary.number === parseInt`) come first in index order; then any `dexId` exact match (case-insensitive, e.g. `0037a`); then `rankByName` results not already included.

- [ ] **Step 1: Failing tests** (use a small inline index built from `PokemonSummary` literals: Charizard #6, Charizard (Mega X Form) #6, Charmander #4, Farfetch'd #83, Flabébé #669, Mr. Mime #122, Porygon-Z #474, Zygarde 10% #718, Vulpix (Alolan Form) #37 dexId `0037A`, Pikachu #25):
  - `searchKey("Farfetch'd") === 'farfetchd'`, `searchKey('Porygon-Z') === 'porygon z'`, `searchKey('Flabébé') === 'flabebe'`, `searchKey('Mr. Mime') === 'mr mime'`.
  - `'char'` → Charizard, Charizard (Mega X Form), Charmander in index order (all tier 1), not Farfetch'd.
  - `'mime'` finds Mr. Mime (word prefix); `'zard'` finds both Charizards (substring); a prefix hit outranks a substring hit (`'pika'` → Pikachu first).
  - Typos: `'charmandr'` → Charmander; `'pikachoo'` → Pikachu; `'pkia'` (length 4, 1 typo allowed but distance 2) → nothing.
  - `'farfetchd'`, `"farfetch'd"`, `'flabebe'` each find their Pokémon.
  - Numbers: `'6'`, `'#6'`, `'006'` → both Charizards first; `'0037a'` → Vulpix (Alolan Form); `'10'` → Zygarde 10% (name match, no #10 in index).
  - `''` and `'   '` → the whole index unchanged.
  - `filterPokemon`: `{ type: 'Fire' }` keeps only Fire; `{ legendary: true }` keeps only legendaries; `{ goodStarter: true }` likewise; `{ rank: 'Rookie' }` keeps `suggestedRank === 'Rookie'`; `{}` keeps all; filters combine with AND.
  Run: `npx vitest run src/dex/search` → Expected: FAIL (module not found).
- [ ] **Step 2: Implement** per the interfaces. Run → Expected: PASS.
- [ ] **Step 3: Commit** `git add src/dex/search.ts src/dex/search.test.ts && git commit -m "feat(dex): fuzzy name/number search and Pokémon filters"`

### Task 3: Dex layout and Pokémon search screen

**Files:**
- Create: `src/dex/DexLayout.tsx`, `src/dex/DataBoundary.tsx`, `src/dex/links.ts`, `src/dex/components/TypeBadge.tsx`, `src/dex/components/Sprite.tsx`, `src/dex/dex.module.css`, `src/dex/screens/PokemonSearchScreen.tsx`, `src/dex/screens/PokemonSearchScreen.test.tsx`
- Modify: `src/routes.tsx`, `src/theme/typeColors.ts` (+ test), `src/shell/DeviceShell.test.tsx`
- Delete: `src/screens/DexScreen.tsx`

**Interfaces:**
- Consumes: Task 1 loaders, `spriteUrl`; Task 2 `searchPokemon`, `filterPokemon`; `RANKS`; `POKEMON_TYPES`.
- Produces:
  - Routes under `dex` (element `<DexLayout />`): index → `PokemonSearchScreen`; `pokemon/:file` → `PokemonEntryScreen` (Task 5); `moves`, `moves/:id` (Task 6); `abilities`, `abilities/:id` (Task 7). Until a task lands, its route is absent.
  - `links.ts`: `pokemonHref(file)`, `moveHref(id)`, `abilityHref(id)` → `/dex/pokemon/<file>`, `/dex/moves/<encodeURIComponent(id)>`, `/dex/abilities/<encodeURIComponent(id)>`.
  - `DexLayout`: tab links `Pokémon` (`/dex`, `end`), `Moves`, `Abilities` styled as the mockup's filter chips, then `<DataBoundary><Outlet /></DataBoundary>`.
  - `DataBoundary({ children })`: Suspense fallback `Scanning…` (role `status`); an error boundary showing `Couldn't read the Pokédex data.`, the error message, and a `Retry` button that calls `clearDataCache()` and remounts the children. It also resets when `location.pathname` changes.
  - `typeColor(type: string): string` in `typeColors.ts`: `TYPE_COLORS` for the 18; `OTHER_TYPE_COLORS = { Typeless: '#8c8c80', Varies: '#6b7280' }`; anything else → `Varies`'s color.
  - `TypeBadge({ type })` (the mockup `.type` pill, `--type: typeColor(type)`); `Sprite({ image, alt, size })` uses `spriteUrl(meta.datasetSha, image)` (reads `use(loadMeta())`), `loading="lazy"`, and on `error` swaps to an empty themed circle with the alt text as its label.
- Screen behavior (`PokemonSearchScreen`): heading `Pokédex` with `<small>{n} entries</small>` showing the filtered count; a search input labelled `Search Pokémon` (placeholder `Search by name or number…`); a `Type` select (`All types` + `POKEMON_TYPES`), a `Suggested rank` select (`All ranks` + `RANKS`), and toggle buttons `Legendary` and `Good starter` (`aria-pressed`). State lives in URL params `q`, `type`, `rank`, `legendary=1`, `starter=1`, written with `replace: true`. Results: cards (sprite, `#dexId`, name, type badges) linking to `pokemonHref(file)`; `RESULTS_PAGE_SIZE = 60` shown, then a `Show more` button; no results → `No Pokémon match.`; query filtered with `useDeferredValue`.

- [ ] **Step 1: Failing tests** (`PokemonSearchScreen.test.tsx`, `useFixtureData()`, `renderApp`):
  - `#/dex` shows heading `Pokédex` and `11 entries`, and a link `Charcadet`.
  - Typing `oink` leaves exactly the two Oinkologne links and the hash contains `q=oink`.
  - Choosing Type `Fire` shows Charcadet, Armarouge, Ceruledge only; pressing `Good starter` then leaves Charcadet only (`aria-pressed="true"`).
  - Opening `#/dex?q=snov&starter=1` restores the input value `snov` and shows Snover.
  - Back-navigation: type `char`, click `Charcadet` (lands on `#/dex/pokemon/charcadet` — before Task 5 assert only the hash), `history.back()`, then the input still reads `char`.
  - `q=zzzz` → `No Pokémon match.`
  - Card images use `https://raw.githubusercontent.com/.../testsha/images/BookSprites/charcadet.png`.
  - Data failure: `failNextFetch()` before render → `Couldn't read the Pokédex data.`; click `Retry` → heading `Pokédex` with `11 entries`.
  - `typeColor('Fire') === '#EE8130'`, `typeColor('Typeless') === '#8c8c80'`, `typeColor('Shadow') === '#6b7280'` (in `typeColors.test.ts`).
  Run: `npx vitest run src/dex src/theme` → Expected: FAIL.
- [ ] **Step 2: Implement** the files above; delete `DexScreen.tsx`; wire routes. `DeviceShell.test.tsx` calls `useFixtureData()` so the Dex home can load. Run: `npm test` → Expected: PASS (all files).
- [ ] **Step 3: Commit** `git add` the files above (+ `git rm src/screens/DexScreen.tsx`) `&& git commit -m "feat(dex): Pokémon search screen with filters, tabs and data loading"`

### Task 4: Evolution formatting and layout

**Files:**
- Create: `src/dex/evolution.ts`, `src/dex/evolution.test.ts`

**Interfaces:**
- Consumes: `EvolutionEdge`, `EvolutionFamily`.
- Produces:
  - `interface EvolutionMethod { method: string; speed?: string; details: string[] }`
  - `formatEvolution(edge: EvolutionEdge): EvolutionMethod` — `method` by kind: `Level`→`Level up`, `Stone`→`Stone`, `Item`→`Item`, `Trade`→`Trade`, `Mega`→`Mega Evolution`, `Form`→`Form change`, `Stat`→`Stat`, `Special`→`Special`, any other kind → the kind itself. `speed` only for `Level`: the edge's speed, or `Unknown` if absent. `details`, in this order, each only if present: `item`; `` `${stat} ${value}` `` (or `stat` alone); `special`; then each `extra` entry as `` `${key}: ${value}` ``.
  - `interface EvolutionNode { id: string; incoming: EvolutionEdge[] }`
  - `layoutFamily(family: EvolutionFamily): EvolutionNode[][]` — stages. Stage 0 = `family.roots`, or `[family.id]` if there are none. Breadth-first along `from → to` edges (in `family.edges` order); each member sits in the stage where it is first reached. Members never reached go in one final stage. `incoming` = every edge in the family whose `to` is that member (so cycle edges still show).

- [ ] **Step 1: Failing tests:**
  - `formatEvolution({from:'snover',to:'abomasnow',kind:'Level',speed:'Medium'})` → `{ method: 'Level up', speed: 'Medium', details: [] }`; with no speed → `speed: 'Unknown'`.
  - `{kind:'Stone', item:'Dusk Stone'}` → `{ method: 'Stone', details: ['Dusk Stone'] }` (no `speed` key).
  - `{kind:'Stat', stat:'Happiness', value:'4'}` → details `['Happiness 4']`; `{kind:'Special', special:'Learning Double Hit'}` → `['Learning Double Hit']`; `{kind:'Level', speed:'Fast', extra:{Region:'Alola'}}` → details `['Region: Alola']`; `{kind:'Mega', item:'Abomasite'}` → method `Mega Evolution`, details `['Abomasite']`; `{kind:'Weird'}` → method `Weird`.
  - Tree: Charcadet family (roots `['charcadet']`, edges to armarouge and ceruledge) → `[[charcadet(incoming [])], [armarouge, ceruledge]]`, each with one incoming edge.
  - Chain + mega: snover → abomasnow → abomasnow-mega-form gives three stages.
  - No roots (Ogerpon-like: 4 members all linked both ways, `id` = first member) → stage 0 is `[id]`, stage 1 the other three; returns (no hang); every member appears exactly once.
  - Cycle with a root (finizen → palafin-zero ⇄ palafin-hero) → stages `[finizen] [palafin-zero] [palafin-hero]`; palafin-zero's `incoming` has 2 edges.
  Run: `npx vitest run src/dex/evolution` → Expected: FAIL.
- [ ] **Step 2: Implement.** Run → Expected: PASS.
- [ ] **Step 3: Commit** `git add src/dex/evolution.ts src/dex/evolution.test.ts && git commit -m "feat(dex): evolution method labels and family stage layout"`

### Task 5: Pokédex entry screen

**Files:**
- Create: `src/dex/screens/PokemonEntryScreen.tsx`, `src/dex/screens/PokemonEntryScreen.test.tsx`, `src/dex/components/NotFound.tsx`
- Modify: `src/routes.tsx`, `src/dex/dex.module.css`

**Interfaces:**
- Consumes: Task 1 loaders; `pokemonHref`, `moveHref`, `abilityHref`; `TypeBadge`, `Sprite`; Task 4 `layoutFamily`, `formatEvolution`; `RANKS`; `searchKey` (to resolve learnset/ability names to records).
- Produces: `NotFound({ what, backTo, backLabel })` — heading `No entry found`, text `No {what} matches this link.`, a link back. Reused by Tasks 6–7.

Screen content (order follows the mockup; `file` from the route param; summary looked up in the index by `file`):
- Title bar `Pokédex entry` with `◀ #<prevDexId>` / `#<nextDexId> ▶` links to neighbors in index order (absent at the ends).
- Scan window with the Book sprite (`alt` = name); name plate: `#dexId`, name (heading level 1), `DexCategory`, type badges; Height `<m> m · <ft> ft`, Weight `<kg> kg · <lbs> lbs`; flavor text.
- **Base stats** panel: `Base HP <n>`, `Suggested rank: <rank>`, chips `Legendary` / `Good starter` when true; one row per attribute (Strength, Dexterity, Vitality, Special, Insight): label, dots, `base / max`. Dots per row = the largest of this Pokémon's five maxima; filled up to base, hollow up to max, faint after. Row has `aria-label="<Attr> <base> of <max>"`.
- **Abilities** panel: each non-empty slot as `<details>`; summary = ability name + tag `Hidden` / `Event` for those slots; body = Effect, then a link `Ability page` to `abilityHref`. An ability name with no record shows the name and no link.
- **Evolution** panel: `layoutFamily` stages left→right (stacked on phones). Each member: sprite + name linking to its entry (current one highlighted, `aria-current="page"`); above each non-stage-0 member, its incoming edges as `method`, `Speed: <speed>` when present, and details. Edges from a member not in the previous stage are prefixed `From <name>:`. A target with no summary (missing from data) shows its id as plain text. Single-member family → `Does not evolve.`
- **Forms** panel (only when any exist): every other summary with the same `number`, as sprite + name links.
- **Learnable moves** panel: groups in `RANKS` order, only non-empty; repeated identical (rank, name) rows shown once; each move is a link (type dot from `typeColor`) to `moveHref`; unresolved names as plain text.
- Unknown `file` → `NotFound` (`what` = `Pokémon`, back to `/dex`, label `Back to the Pokédex`).

- [ ] **Step 1: Failing tests** (`useFixtureData()`):
  - `#/dex/pokemon/charcadet`: heading `Charcadet`; `#0935`; text `Fire`; `Base HP` value; `Suggested rank: Starter`; `Good starter` chip; attribute row `Strength <base> of <max>` (values from the fixture file); abilities `Flash Fire` and `Flame Body`; clicking `Flash Fire` reveals its effect text; evolution shows links `Armarouge` and `Ceruledge` with `Wearing Auspicious Armor` / `Wearing Malicious Armor`; learnset group `Starter` contains links `Ember`, `Leer`, `Fire Blast` (the `FIre Blast` typo resolves) and group `Ace` contains plain text `Any Move` (no link); `Fire Blast` link href ends `#/dex/moves/fire-blast`.
  - Prev/next: Charcadet shows `◀ #0916`-style link to the previous summary in index order and `#0936 ▶` to Armarouge.
  - `#/dex/pokemon/abomasnow`: evolution shows `Snover`, `Abomasnow` (`aria-current="page"`), `Abomasnow (Mega Form)` with `Mega Evolution` and `Abomasite`; `Speed: Medium` appears.
  - `#/dex/pokemon/floette`: renders; `Florges` appears as plain text (not a link); `Stone`, `Shiny Stone`.
  - `#/dex/pokemon/oinkologne-female-form`: Forms panel links `Oinkologne (Male Form)`; Hidden tag next to `Gluttony`.
  - `#/dex/pokemon/farfetch-d`: heading `Farfetch'd`; `Does not evolve.`
  - `#/dex/pokemon/nope` → `No entry found` and a link `Back to the Pokédex`.
  - Smoke test on the real dataset (`describe` with `useRealData()`): `#/dex/pokemon/charizard` shows heading `Charizard`, links `Charmeleon` and `Charizard (Mega X Form)`, `Medium` speed, and a learnset link `Flamethrower`; `#/dex/pokemon/ogerpon-teal-mask-form` renders all four Ogerpon masks.
  Run: `npx vitest run src/dex/screens/PokemonEntryScreen` → Expected: FAIL.
- [ ] **Step 2: Implement** and add the route. Run: `npm test` → Expected: PASS.
- [ ] **Step 3: Commit** `git add src/dex src/routes.tsx && git commit -m "feat(dex): Pokédex entry with stats, abilities, evolution line, forms and learnset"`

### Task 6: Move search and move page

**Files:**
- Create: `src/dex/screens/MoveSearchScreen.tsx`, `src/dex/screens/MoveScreen.tsx`, `src/dex/screens/MoveScreens.test.tsx`
- Modify: `src/routes.tsx`, `src/dex/dex.module.css`, `src/dex/links.ts` test (`src/dex/links.test.ts`)

**Interfaces:**
- Consumes: `loadMoves`, `loadMoveLearners`, `loadPokemonIndex`; `rankByName`; `TypeBadge`, `Sprite`, `NotFound`; links; `RANKS`.
- Move search screen: heading `Moves` with `<small>{n} moves</small>`; input labelled `Search moves`; `Type` select (`All types` + types present in the move data, sorted); `Category` select (`All categories` + categories present, sorted); URL params `q`, `type`, `category`; rows link to `moveHref` and show name, type badge, category, `Power <n>`; `RESULTS_PAGE_SIZE` + `Show more` as in Task 3; empty → `No moves match.`
- Move page (`:id` decoded by the router; record found by `_id`): heading = name; type badge; facts `Category`, `Power`, `Accuracy` (`Accuracy1` + ` + Accuracy2` when present), `Damage` (`Damage1` + ` + Damage2` when present; `—` when both empty), `Target`; `Effect`, then `Description` in the flavor style. **Learned by** panel: count `Learned by <n> Pokémon`, groups in `RANKS` order, each Pokémon a sprite card linking to its entry; none → `No Pokémon learn this move.` Unknown id → `NotFound` (`what` = `move`, back to `/dex/moves`, `Back to moves`).

- [ ] **Step 1: Failing tests:**
  - `links.test.ts`: for ids `curse_(non-ghost)` and `forest's-curse`, `decodeURIComponent(moveHref(id).split('/').pop()!) === id`.
  - `#/dex/moves`: `13 moves`; typing `ember` leaves the `Ember` link; Category `Support` shows Leer, Sand Attack, Tail Whip only; hash holds `category=Support`.
  - `#/dex/moves/ember`: heading `Ember`, `Fire`, `Special`, `Power`, `2`, `Accuracy` `Dexterity + Channel`, `Target` `Foe`; `Learned by 3 Pokémon`; group `Starter` links Charcadet, Armarouge, Ceruledge.
  - `#/dex/moves/fire-blast`: learned by Charcadet (via the typo) at `Starter`.
  - `#/dex/moves/leer`: `Damage` shows `—`.
  - `#/dex/moves/nope` → `No entry found`, link `Back to moves`.
  - `TypeBadge` renders `Typeless` with the `Typeless` color (inline style contains `#8c8c80`).
  Run: `npx vitest run src/dex` → Expected: FAIL.
- [ ] **Step 2: Implement**, add routes. Run: `npm test` → Expected: PASS.
- [ ] **Step 3: Commit** `git add src/dex src/routes.tsx && git commit -m "feat(dex): move search and move page with every learner by rank"`

### Task 7: Ability search and ability page

**Files:**
- Create: `src/dex/screens/AbilitySearchScreen.tsx`, `src/dex/screens/AbilityScreen.tsx`, `src/dex/screens/AbilityScreens.test.tsx`
- Modify: `src/routes.tsx`, `src/dex/dex.module.css`

**Interfaces:**
- Consumes: `loadAbilities`, `loadAbilityHolders`, `loadPokemonIndex`; `rankByName`; `Sprite`, `NotFound`; links.
- Ability search: heading `Abilities` with `<small>{n} abilities</small>`; input labelled `Search abilities`; URL param `q`; rows link to `abilityHref` with name and the effect clamped to two lines; paging as Task 3; empty → `No abilities match.`
- Ability page: heading = name; `Effect`; `Description`; **Pokémon with this ability** panel: `<n> Pokémon`, cards in index order, each tagged `Hidden` or `Event` when that is its slot (a Pokémon holding it in two slots appears once, with the more notable tag: event > hidden > none); none → `No Pokémon have this ability.` Unknown id → `NotFound` (`what` = `ability`, back to `/dex/abilities`, `Back to abilities`).

- [ ] **Step 1: Failing tests:**
  - `#/dex/abilities`: `14 abilities`; typing `aroma` leaves `Aroma Veil` and `Lingering Aroma`.
  - `#/dex/abilities/gluttony`: heading `Gluttony`; `2 Pokémon`; both Oinkologne cards tagged `Hidden`.
  - `#/dex/abilities/flash-fire`: `3 Pokémon`, no tags.
  - `#/dex/abilities/nope` → `No entry found`, link `Back to abilities`.
  Run: `npx vitest run src/dex/screens/AbilityScreens` → Expected: FAIL.
- [ ] **Step 2: Implement**, add routes. Run: `npm test` → Expected: PASS.
- [ ] **Step 3: Commit** `git add src/dex src/routes.tsx && git commit -m "feat(dex): ability search and ability page with every holder"`

### Task 8: Real-browser check and docs

**Files:**
- Modify: `CLAUDE.md` (Layout: `src/dex/`, test harness note), `src/dex/dex.module.css` (only if the check finds layout bugs)

- [ ] **Step 1:** `npm run lint && npm test && npm run build` → Expected: all pass; build prints `Built 1200 pokemon …`.
- [ ] **Step 2:** `npm run preview`; with headless Edge, screenshot `#/dex`, `#/dex?q=char`, `#/dex/pokemon/charizard`, `#/dex/pokemon/eevee`, `#/dex/moves/flamethrower`, `#/dex/abilities/levitate` at desktop width and via 390 px iframes (headless Edge's minimum window width — Phase 0 lesson). Expected: matches the mockups' look; sprites load; nothing overflows on the phone width. Fix CSS issues found. Stop the preview process (by its own pid).
- [ ] **Step 3:** Update `CLAUDE.md`: `src/dex/` (Dex screens, search, evolution layout), `src/test/fixtureData.ts` (`useFixtureData`/`useRealData` serve built data to app tests), and that app tests are type-checked by `tsconfig.test.json`.
- [ ] **Step 4: Commit** `git add CLAUDE.md src/dex && git commit -m "docs: Phase 1 layout notes"` (skip the CSS path if unchanged).
