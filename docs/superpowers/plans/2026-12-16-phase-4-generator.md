# Phase 4: GM Random Pokémon Generator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The GM picks a Pokémon and a rank (either can be left blank for random) and a stat mode (Random or Optimized), gets a rules-legal Pokémon sheet, edits it, and re-rolls, sends it to the Box, exports it or copies it as text.

**Architecture:** All generation is pure functions in `src/game/generator.ts`, `src/game/generatorBuild.ts` and `src/game/generatorOptimized.ts`. They take a random-number function, so tests can fix the outcome. `src/gm/` holds a `GmProvider` (in the device shell, above the routes, like `DiceProvider`). It keeps the inputs and the current generated sheet in memory and builds the same `SheetView` bundle the existing sheet sections take. The sections get a `saved` flag so they can hide save-only parts.

**Tech Stack:** React 19, react-router 8 (hash router), TypeScript ~6, CSS modules, Vitest + Testing Library + jsdom. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-16-phase-4-generator-design.md`

## Global Constraints

- **No magic numbers.** Rule values and generator tunables live in `src/rules/` as named exports. ESLint forbids numeric literals in `src/game/` except 0 and 1 (tests are exempt).
- **Copy** quoted in the spec or below is exact.
- **The save format doesn't change.** Generating and editing never write the save. Only Send to Box does.
- **App tests:** `useFixtureData()`, `await renderApp(hash)`, `readSave()` inside `waitFor`. Fix randomness with `vi.spyOn(Math, 'random')`, or by choosing the Pokémon by name.
- **Prettier:** run it only on the files you changed (running it on all of `src` reformats `src/game/typeChart.ts`).
- **Committing:** exact paths only, never `git add -A` or `git add .`. Never `README.md`, `HANDOFF.md` or the corebook PDF. End every commit message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Branch:** `phase-4-generator` (already created; the design and this plan are committed on it).

## Review Focus

1. **A species with very few moves** (Ditto and Unown know 1, Cosmog 2), or none that deal damage at its rank, gets every move it has, with no crash or endless loop. Task 3: `a species with fewer moves than slots gets all of them`; Task 4: `optimized with no damaging moves gives support only`.
2. **A Legendary below Champion** has every attribute at its max. The points stay unspent with no endless loop, and the screen says "Every attribute is at its limit." Task 3: `capped attributes leave points unspent`; Task 6: `says when attribute points can't be spent`.
3. **A Pokémon name that doesn't match** (a typo, or half a name) can't silently generate something else. Task 6: `an unknown name disables Generate`.
4. **A full party and boxes** on Send to Box shows "Your party and boxes are full." and keeps the GM's result. Task 7: `send to box when everything is full`.
5. **Leaving the GM screen and coming back** keeps the result and the inputs, and editing never touches the save. Task 6: `the result survives navigation and edits don't write the save`.

---

### Task 1: Rule values

**Files:**
- Modify: `src/rules/generator.ts`, `src/rules/characters.ts`, `src/rules/rules.test.ts`
- Create: `src/rules/generator.test.ts`

**Interfaces — produces (all exported through `src/rules/index.ts`):**
- `generator.ts`: remove `LEGENDARY_RANK_OFFSET_BELOW`. Keep `STANDARD_RANK_SPREAD = 1`, `SUGGESTED_RANK_WEIGHT = 60` and `ADJACENT_RANK_WEIGHT = 20`, re-commented as applying to every species, Legendaries included (Colton, 2026-12-16). Add:
  - `GENERATOR_EXCLUDED_IDS: readonly string[]`: `'egg'`, `'aegislash-blade-form'`, `'darmanitan-zen-form'`, `'darmanitan-galarian-zen-form'`, `'minior-core'`, `'wishiwashi-swarm-form'`, `'eiscue-no-ice-form'`, `'palafin-hero-form'`, `'meloetta-pirouette-form'`, `'terapagos-terastal-form'`, `'terapagos-stellar-form'`, `'eternatus-eternamax-form'`, then `...SWITCH_FORM_IDS` (imported from `./forms`)
  - `OPTIMIZED_SUPPORT_SHARE = 1 / 3`: at most this share of an Optimized Pokémon's move slots (rounded down) are support moves
  - `OPTIMIZED_ATTRIBUTE_FALLBACK: readonly PokemonAttribute[] = ['Vitality', 'Insight', 'Dexterity']`
  - `OPTIMIZED_SKILL_FALLBACK: readonly PokemonSkill[] = ['Evasion', 'Alert', 'Clash']`

  Comment each as a generator choice (design 2026-12-16), not a corebook rule.
- `characters.ts`: `CAUGHT_HAPPINESS = 2` and `CAUGHT_LOYALTY = 1` (p.103), next to the starter values.

- [x] **Step 1: Write the failing tests.** In `rules.test.ts`, change the `generator weights (spec Phase 4)` test to drop `LEGENDARY_RANK_OFFSET_BELOW`, and add `CAUGHT_HAPPINESS` 2 and `CAUGHT_LOYALTY` 1. Create `generator.test.ts`, which reads the real dataset the way `forms.test.ts` does (copy its `datasetIds` helper and timeout), with:
  - `every excluded id is in the dataset`
  - `the excluded list includes every switch form`
- [x] **Step 2:** Run `npx vitest run src/rules`. Expected: FAIL (missing exports).
- [x] **Step 3: Implement** the values above. Remove `LEGENDARY_RANK_OFFSET_BELOW` from the imports in `rules.test.ts`.
- [x] **Step 4:** Run `npx vitest run src/rules && npm run lint`. Expected: PASS, no lint errors.
- [x] **Step 5: Commit** `feat(rules): generator values for phase 4`.

### Task 2: Rank odds and the species pick

**Files:**
- Create: `src/game/generator.ts`, `src/game/generator.test.ts`, `src/test/rng.ts`

**Interfaces:**
- Consumes: Task 1 values; `PokemonSummary` (`src/data/types.ts`); `RANKS`, `rankIndex`.
- Produces:
  - `src/test/rng.ts`: `seededRng(seed: number): Rng`, a small deterministic generator (mulberry32) returning numbers in [0, 1)
  - `generator.ts`:
    - `type Rng = () => number`, which returns a number in [0, 1), like `Math.random`
    - `rankOdds(suggested: Rank): Record<Rank, number>`: the weight of every rank, 0 outside the spread
    - `pickWeighted<T>(items: readonly T[], weight: (t: T) => number, rng: Rng): T | null`: null when every weight is 0
    - `pickOne<T>(items: readonly T[], rng: Rng): T | null`
    - `shuffle<T>(items: readonly T[], rng: Rng): T[]`
    - `rollRank(suggested: Rank, rng: Rng): Rank`
    - `randomPool(index: readonly PokemonSummary[]): PokemonSummary[]`: drops Megas (`isMega`) and `GENERATOR_EXCLUDED_IDS`
    - `pickTarget(index: readonly PokemonSummary[], input: { speciesId: string | null; rank: Rank | null }, rng: Rng): { summary: PokemonSummary; rank: Rank } | null`. With `speciesId` set, it finds that species in the full index (Megas and excluded ones included) and rolls the rank only when `rank` is null. With `speciesId` null and `rank` null, every species in `randomPool` is equally likely, then its rank is rolled. With only `rank` set, species are weighted by `rankOdds(s.suggestedRank)[rank]`. Null when nothing fits.

- [x] **Step 1: Write the failing tests** in `generator.test.ts`:
  - `rankOdds: a Standard species is 20 / 60 / 20`: `{ Rookie: 20, Standard: 60, Advanced: 20 }`, and every other rank 0
  - `rankOdds: Starter is 80 / 20 and Champion is 20 / 80`
  - `rankOdds: a Legendary uses the same rule` (the function takes only the rank, so this checks Ace → Expert 20, Ace 60, Master 20)
  - `the random pool drops Megas and the excluded list` (a small index with `abomasnow-mega-form` (`isMega`), `egg`, `aegislash-blade-form`, `groudon-primal-form`, `aegislash` and `snover`; only the last two are left)
  - `a chosen Pokémon can be a Mega or excluded`
  - `a chosen rank only picks species that can have it` (a Champion-suggested and a Starter-suggested species, rank Rookie: always the Starter one)
  - `a chosen rank weights species by their own odds`: one Rookie-, one Standard- and one Starter-suggested species, rank Rookie, 3,000 seeded picks. They come out at 60% / 20% / 20%, each within 3 percentage points.
  - `a chosen Pokémon and rank are kept as they are` (Starter-suggested species at Master)
  - `a rank nobody can have gives null`
- [x] **Step 2:** Run `npx vitest run src/game/generator.test.ts`. Expected: FAIL.
- [x] **Step 3: Implement.** `rankOdds` gives the suggested rank `SUGGESTED_RANK_WEIGHT`. Each rank within `STANDARD_RANK_SPREAD` on either side gets `ADJACENT_RANK_WEIGHT`, and the weight of a side that falls off the end of `RANKS` is added to the suggested rank.
- [x] **Step 4:** Run `npx vitest run src/game/generator.test.ts && npm run lint`. Expected: PASS.
- [x] **Step 5: Commit** `feat(game): generator rank odds and species pick`.

### Task 3: The Random build

**Files:**
- Create: `src/game/generatorBuild.ts`, `src/game/generatorBuild.test.ts`, `src/test/legal.ts`

**Interfaces:**
- Consumes: `Rng`, `pickOne`, `shuffle` (Task 2); `createSheet`, `attributeCap`, `attributeBase`, `deriveSheet`, `type PokemonSheet`, `type Slot` (`pokemonSheet.ts`); `normalizeName` (`src/data/normalize.ts`); `MoveRecord`, `NatureRecord`, `PokemonRecord`; `maxMovesKnown`, `CAUGHT_HAPPINESS`, `CAUGHT_LOYALTY`.
- Produces (`generatorBuild.ts`):
  - `type StatMode = 'random' | 'optimized'`
  - `interface GenerateInput { species: PokemonRecord; rank: Rank; mode: StatMode; moves: readonly MoveRecord[]; natures: readonly NatureRecord[]; uid: string }`
  - `GENERATED_SLOT: Slot = { area: 'party', index: 0 }`: a placeholder, never saved (`importPokemon` picks the real slot)
  - `learnableMoves(species: PokemonRecord, rank: Rank, moves: readonly MoveRecord[]): MoveRecord[]`: its learnset at that rank or lower, matched by `normalizeName`, unresolved names skipped, each move once
  - `isDamaging(move: MoveRecord): boolean`: true when its `Category`, split on `/`, includes `Physical` or `Special`
  - `baseSheet(input: GenerateInput, rng: Rng): PokemonSheet`: `createSheet(species, rank, uid, GENERATED_SLOT)`, plus a random nature `_id`, a random ability from the non-blank `Ability1` / `Ability2` (`''` when both are blank), and `CAUGHT_HAPPINESS` / `CAUGHT_LOYALTY`
  - `spreadAttributesRandom(sheet, species, rng): PokemonSheet`, `spreadSkillsRandom(sheet, rng): PokemonSheet` and `spreadSocialRandom(sheet, rng): PokemonSheet`: each point goes to a random choice that isn't at its limit, until the rank's budget is spent or everything is at its limit
  - `pickMovesRandom(pool: readonly MoveRecord[], count: number, rng: Rng, known?: readonly string[]): string[]`: move `_id`s, at most `count`, none from `known`. If the pool has a damaging move and `known` has none, the first pick is a random damaging move.
  - `generatePokemon(input: GenerateInput, rng: Rng): PokemonSheet`: this task implements only `mode: 'random'` (base sheet, then attributes, then skills, then social, then moves up to `maxMovesKnown(Insight after attributes)`). `'optimized'` calls `generateOptimized` from Task 4; until then it throws.
- Produces (`src/test/legal.ts`): `legalProblems(sheet: PokemonSheet, species: PokemonRecord, moves: readonly MoveRecord[]): string[]`, which returns [] when the sheet keeps every rule. Checks: each budget's `spent ≤ total`; each attribute ≤ its cap; each skill ≤ the skill limit; each social attribute ≤ `SOCIAL_ATTRIBUTE_LIMIT`; `moves.length ≤ maxMoves`; every move is in `learnableMoves`; no move twice; at least one damaging move when `learnableMoves` has one; the ability is in `Ability1` / `Ability2`; Happiness 2 and Loyalty 1.

- [x] **Step 1: Write the failing tests** in `generatorBuild.test.ts`, with hand-made records like `pokemonSheet.test.ts` does:
  - `learnableMoves stops at the rank and matches names loosely` (`FIre Blast` and `Strength ` resolve; a Standard move is left out at Rookie; an unknown name is skipped)
  - `isDamaging`: `Physical`, `Special`, `Physical/Special` and `Support/Physical/Special` → true; `Support` → false
  - `a random build is legal at every rank` (200 seeds × every rank: `legalProblems` is `[]`)
  - `a random build spends every point it can` (for a species with room: the attribute, skill and social budgets have `left === 0`)
  - `capped attributes leave points unspent` (a species with `MaxX === X` everywhere, at Ace: attribute budget `left === 10`, no hang)
  - `at Champion, attributes may go 2 past the max`
  - `a species with fewer moves than slots gets all of them`
  - `the ability never comes from hidden or event abilities` (500 seeds)
  - `two seeds give different builds` (sanity check)
- [x] **Step 2:** Run `npx vitest run src/game/generatorBuild.test.ts`. Expected: FAIL.
- [x] **Step 3: Implement.** Spend points through `changeAttribute` / `changeSkill` / `changeSocial` from `pokemonSheet.ts`, so the limits are the sheet's own. Pick only among choices whose step returns `ok`.
- [x] **Step 4:** Run `npx vitest run src/game && npm run lint`. Expected: PASS.
- [x] **Step 5: Commit** `feat(game): random generator build`.

### Task 4: The Optimized build

**Files:**
- Create: `src/game/generatorOptimized.ts`, `src/game/generatorOptimized.test.ts`
- Modify: `src/game/generatorBuild.ts` (route `'optimized'` to `generateOptimized`)

**Interfaces:**
- Consumes: everything in Task 3; `OPTIMIZED_SUPPORT_SHARE`, `OPTIMIZED_ATTRIBUTE_FALLBACK`, `OPTIMIZED_SKILL_FALLBACK`; `POKEMON_ATTRIBUTES`, `POKEMON_SKILLS`, `SOCIAL_ATTRIBUTES`.
- Produces:
  - `type Lean = 'Physical' | 'Special'`
  - `leanOf(species: PokemonRecord, pool: readonly MoveRecord[], rng: Rng): Lean`
  - `pickMovesOptimized(species: PokemonRecord, pool: readonly MoveRecord[], count: number, rng: Rng): string[]`
  - `fitAttributes(sheet, species, moves: readonly MoveRecord[], rng): PokemonSheet`, `fitSkills(sheet, moves, rng): PokemonSheet` and `fitSocial(sheet, moves, rng): PokemonSheet`
  - `generateOptimized(input: GenerateInput, rng: Rng): PokemonSheet`: base sheet, then moves with `count = maxMovesKnown(species.Insight)`, then `fitAttributes`, `fitSkills` and `fitSocial`. Last, `pickMovesRandom(pool, maxMovesKnown(newInsight) − moves.length, rng, known)` fills any slots the raised Insight added.

**Move choice** (the spec's "make sense together"):
```
lean    = the higher of MaxStrength (Physical) and MaxSpecial (Special); on a tie, the category
          with more damaging moves in the pool (a 'Physical/Special' move counts for both);
          on a tie again, rng
slots   = count
support = floor(slots × OPTIMIZED_SUPPORT_SHARE); damaging = slots − support
G1 = damaging moves of the lean whose Type is one of the species' types
G2 = other damaging moves of the lean: one at a time, preferring a Type not yet among the
     species' types and the moves chosen so far
G4 = damaging moves not of the lean
S  = support moves
fill `damaging` from G1, then G2, then G4; then `support` from S;
then, while slots remain, take more from G1, G2, G4, then S; random within each group
```

**Fitting points:** for each point, find the choices the chosen moves use and that aren't at their limit. Give the point to the one used by the most moves, breaking ties with `rng`. A move counts once per field it uses:
- `fitAttributes`: `Accuracy1` and `Damage1` when they name a Pokémon attribute
- `fitSkills`: `Accuracy2` when it names a Pokémon skill
- `fitSocial`: `Accuracy1` when it names a social attribute

A field with a choice (`Strength/Dexterity`, `Channel/Nature`, `Tough/Cute`) counts toward the option the Pokémon is currently higher in. A field that names nothing in the list (`Will`, `SameAsBaseMove`, `Empathy`, `''`) is ignored. When nothing used is left below its limit, attributes go down `OPTIMIZED_ATTRIBUTE_FALLBACK` and skills down `OPTIMIZED_SKILL_FALLBACK`; after those, the rest go at random. Leftover social points go at random.

- [x] **Step 1: Write the failing tests** in `generatorOptimized.test.ts`:
  - `lean follows the higher max` (MaxSpecial 5 vs MaxStrength 3 → Special); `a tied max leans to the category with more moves`
  - `optimized moves are mostly damaging moves of the lean, STAB first`: 6 slots, a pool with 3 STAB special, 3 other special, 3 physical and 3 support moves gives the 3 STAB special moves, 1 other special and 2 support (`floor(6 / 3)`), with no physical move
  - `when the lean runs out, the other category fills in before extra support`
  - `optimized with no damaging moves gives support only`
  - `attribute points follow the moves`: with Special and Dexterity moves only, at Standard (4 points), the points go only to Special and Dexterity, while they have room
  - `skill points follow the moves, then Evasion, Alert, Clash`
  - `social points follow moves that roll a social attribute` (a Cute + Perform move at Rookie: Cute gets the social points while it has room)
  - `raised Insight adds more moves` (a species whose moves use Insight: final `moves.length === maxMovesKnown(final Insight)` when the pool is big enough)
  - `an optimized build is legal at every rank` (200 seeds × every rank, `legalProblems` is `[]`)
- [x] **Step 2:** Run `npx vitest run src/game/generatorOptimized.test.ts`. Expected: FAIL.
- [x] **Step 3: Implement**, spending points through the same `change*` functions as Task 3.
- [x] **Step 4:** Run `npx vitest run src/game && npm run lint`. Expected: PASS.
- [x] **Step 5: Commit** `feat(game): optimized generator build`.

### Task 5: Mega to normal form, and Copy as text

**Files:**
- Create: `src/game/generatorOutput.ts`, `src/game/generatorOutput.test.ts`

**Interfaces:**
- Consumes: `changeSpecies` (`evolution.ts`), `speciesAbilities`, `deriveSheet`, `movePools`, `sheetStats` (`moveRoll.ts`), `EvolutionFamily`, `pickOne`.
- Produces:
  - `megaBaseId(megaId: string, family: EvolutionFamily | undefined): string | null`: the `from` of the edge with `kind === 'Mega'` and `to === megaId`
  - `megaToNormal(sheet: PokemonSheet, normal: PokemonRecord, rng: Rng): PokemonSheet`: `changeSpecies(sheet, normal, ability)`. It keeps the current ability when `normal` has it in `Ability1` / `Ability2`; otherwise it picks one of those at random.
  - `pokemonText(view: { sheet: PokemonSheet; species: PokemonRecord; derived: SheetDerived }, moves: readonly MoveRecord[], natureName: string | null): string`

**Copy as text format** (lines joined with `\n`; a line with nothing to show is left out; skills only above 0; a pool that can't be worked out shows `—`):
```
Frosty (Snover), Standard
Grass / Ice · Ability: Snow Warning · Nature: Adamant
HP 6 · Will 5 · Def 3 · Sp.Def 3 · Initiative 2 · Evasion 2 · Clash 4 physical / 3 special
Attributes: Strength 3/4 · Dexterity 1/3 · Vitality 3/4 · Special 2/4 · Insight 2/4
Social: Tough 2 · Cool 1 · Beauty 1 · Cute 2 · Clever 1
Skills: Brawl 2 · Channel 1 · Evasion 1
Moves:
- Powder Snow (Ice, Special): accuracy 3, damage 5
- Leer (Normal, Support): accuracy 3
```
With no nickname, the first line is `Snover, Standard`.

- [x] **Step 1: Write the failing tests:**
  - `megaBaseId finds the Mega's normal form` (Abomasnow's family); `null for a non-Mega`
  - `megaToNormal keeps points that fit and cuts the rest`
  - `megaToNormal keeps the ability when the normal form has it, else picks Ability1 or Ability2`
  - `pokemonText matches the format` (a fixed sheet, comparing the whole string)
  - `pokemonText leaves out empty lines` (no skills above 0, no nature, a nickname)
- [x] **Step 2:** Run `npx vitest run src/game/generatorOutput.test.ts`. Expected: FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4:** Run `npx vitest run src/game && npm run lint`. Expected: PASS.
- [x] **Step 5: Commit** `feat(game): mega to normal form and copy as text`.

### Task 6: The GM screen: inputs, generate and edit

**Files:**
- Create: `src/gm/GmContext.ts`, `src/gm/GmProvider.tsx`, `src/gm/GmScreen.tsx`, `src/gm/GeneratorForm.tsx`, `src/gm/useGeneratedView.ts`, `src/gm/gm.module.css`, `src/gm/GmScreen.test.tsx`
- Modify: `src/shell/DeviceShell.tsx` (wrap in `GmProvider` inside `DiceProvider`), `src/routes.tsx` (point `gm` at `src/gm/GmScreen`), `src/sheet/useSheet.ts` (add `saved` to `SheetView`, `true` there), `src/sheet/SpeciesChange.tsx` (no Evolve choices when `!view.saved`), `src/sheet/CombatPanel.tsx` (no `<BattleForms>` when `!view.saved`)
- Delete: `src/screens/GmScreen.tsx`

**Interfaces:**
- Consumes: `pickTarget` (Task 2), `generatePokemon`, `StatMode` (Task 3), `deriveSheet`, `battleBondLevel`, the data loaders, `useSave`.
- Produces:
  - `SheetView.saved: boolean`: false for a generated Pokémon
  - `GmContext.ts`: `interface GmState { speciesQuery: string; rank: Rank | null; mode: StatMode; sheet: PokemonSheet | null; label: string | null; setSpeciesQuery(q: string): void; setRank(r: Rank | null): void; setMode(m: StatMode): void; generate(): Promise<void>; update(change: (s: PokemonSheet) => PokemonSheet): void }` and `useGm(): GmState`. `label` is the mode line of the last generation.
  - `generate()` resolves the query (blank → `null`; otherwise an exact `normalizeName` match on a summary name), calls `pickTarget` with `Math.random`, awaits `loadPokemon`, `loadMoves` and `loadNatures`, then sets `sheet` from `generatePokemon` (with `uid: crypto.randomUUID()`) and `label`.
  - `cappedNotice(derived: SheetDerived): boolean` in `useGeneratedView.ts`: true when the attribute budget has points left and every attribute equals its cap.
  - `useGeneratedView(): SheetView | null`: built from `useGm().sheet`. The species record is loaded through the index entry for `sheet.speciesId`, so it follows Change Form. `derived` is `deriveSheet(sheet, species, useSave().data.options.defense)`, with `battleBond` set to the level. It has `trainer: undefined`, `bond: { level, uncapped: level, inBox: false, cappedBy: null }`, `update` and `updateWithTrainer` writing to the GM state (the latter applies `change(sheet, undefined)` and ignores a null result), and `saved: false`.

**Screen** (`#/gm`, title "GM tools"):
- **Pokémon:** a text input with a `<datalist>` of every summary name, placeholder "Any Pokémon".
- **Rank:** a select with "Any rank" first, then `RANKS`.
- **Stats:** two toggle buttons, "Random" and "Optimized" (`aria-pressed`). The default is Random; the choice lives in the provider for the session.
- **Generate.**
- When the query names no Pokémon: `No Pokémon called "<query>".`, and Generate is disabled.
- The mode line, as a live region: `<Random Pokémon | name> · <Random rank | rank> · <Random | Optimized>`, from the inputs used for the last generation.
- Under it, the same sections as `PokemonSheetScreen` (Card, Vitals, Battle, Combat, Moves, Build, Bond) in the same two columns, fed by `useGeneratedView()`. No Release button.
- When the attribute budget has points left and every attribute is at its cap: `Every attribute is at its limit.`

- [x] **Step 1: Write the failing tests** in `GmScreen.test.tsx` (`useFixtureData()`):
  - `generates a chosen Pokémon at a chosen rank`: type `Snover`, pick `Advanced`, Generate. The sheet heading shows Snover, the mode line reads `Snover · Advanced · Random`, and the attribute budget is spent.
  - `a blank Pokémon and rank still generate` (`Math.random` mocked): the mode line reads `Random Pokémon · Random rank · Random`. The Pokémon is not the fixture's Mega.
  - `an unknown name disables Generate`: type `Snov`, and the message and the disabled button show.
  - `optimized mode shows in the mode line`
  - `the GM screen hides Evolve, the battle form row and Release`: Snover (which can evolve) shows no Evolve; the Abomasnow Mega shows no "Battle form" row.
  - `the result survives navigation and edits don't write the save`: seed a save, generate, press a + stepper, go to `#/dex` and back. The edited value is still there, and `readSave()` equals the seeded save.
  - `says when attribute points can't be spent`: a unit test of `cappedNotice` (true for a derived value with every attribute at its cap and points left; false when one has room, and false when no points are left). The screen shows `Every attribute is at its limit.` exactly when it's true.
- [x] **Step 2:** Run `npx vitest run src/gm`. Expected: FAIL.
- [x] **Step 3: Implement.** Wrap the screen in `DataBoundary`, as the other screens do.
- [x] **Step 4:** Run `npx vitest run && npm run lint`. Expected: PASS, including every existing sheet test (they now get `saved: true`).
- [x] **Step 5: Commit** `feat(gm): generator screen with an editable result`.

### Task 7: Actions: Re-roll, Send to Box, Export, Copy as text

**Files:**
- Create: `src/gm/GeneratedActions.tsx`, `src/gm/GmActions.test.tsx`
- Modify: `src/gm/GmScreen.tsx`

**Interfaces:**
- Consumes: `useGm().generate`, `megaBaseId`, `megaToNormal`, `pokemonText` (Task 5), `useSave().importPokemon` and `data.boxNames`, `slotLabel`, `sheetHref`, `ExportButton` with `pokemonContent`, `loadEvolutions`, `loadPokemon`.

**Behavior** (the button row under the sheet):
- **Re-roll:** `generate()` with the current inputs, replacing any edits without asking.
- **Send to Box:** a Mega (`summary.isMega`) first goes through `megaToNormal`, with the normal form from `megaBaseId`. Then `importPokemon(sheet, { replace: false })`.
  - Success: `Sent to <slotLabel(slot, boxNames)> · ` followed by an `Open sheet` link to `sheetHref(uid)`.
  - Full: `Your party and boxes are full.`

  The GM result is unchanged, and pressing again adds another copy (`importPokemon` gives a copy a new `uid`).
- **Export:** `<ExportButton content={pokemonContent(sheet)}>Export</ExportButton>`. A Mega exports as a Mega.
- **Copy as text:** `navigator.clipboard.writeText(pokemonText(…))`, then `Copied.`. When the clipboard is missing or refuses: `Couldn't copy: your browser blocked it.`

- [x] **Step 1: Write the failing tests** in `GmActions.test.tsx` (`useFixtureData()`):
  - `send to box saves the build`: generate Snover at Rookie, then Send. `readSave()` (in `waitFor`) has one Pokémon with the same species, rank, attribute points, skills and moves; "Sent to Party" and "Open sheet" show.
  - `send twice adds a copy with a new uid`
  - `a Mega arrives in the Box as its normal form`: Abomasnow (Mega Form) gives a saved species `abomasnow`, with its attribute points within Abomasnow's limits.
  - `send to box when everything is full` (seed `PARTY_SIZE + BOX_COUNT × BOX_SLOTS` Pokémon): the message shows, nothing is written, and the sheet is still on screen.
  - `re-roll replaces the result` (`Math.random` mocked to two sequences: the uid or the build changes)
  - `export downloads a Pokémon file` (replace `files.download` as the `src/backup/` tests do; the file's `kind` is `pokemon`)
  - `copy as text writes the summary` (stub `navigator.clipboard.writeText`; its argument starts with `Snover, Rookie`); `copy shows a message when blocked`
- [x] **Step 2:** Run `npx vitest run src/gm`. Expected: FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4:** Run `npx vitest run && npm run lint`. Expected: PASS.
- [x] **Step 5: Commit** `feat(gm): re-roll, send to box, export and copy as text`.

### Task 8: Real-data sweep, docs and the browser check

**Files:**
- Create: `src/game/generator.real.test.ts`
- Modify: `CLAUDE.md`, `docs/superpowers/specs/2026-12-10-poketool-roadmap-design.md`, `docs/superpowers/plans/2026-12-16-phase-4-generator.md` (tick the boxes)

- [x] **Step 1: Write the sweep test** with `useRealData()`. Read `pokemon-index.json`, every `pokemon/<file>.json` and `moves.json` from `outDir`. For every species, every rank and both modes, with one seed each, `legalProblems` is `[]`. Also check that 2,000 fully random picks (`pickTarget` with both inputs null) never return a Mega or an id in `GENERATOR_EXCLUDED_IDS`. Give the test the real-data build timeout.
- [x] **Step 2:** Run `npx vitest run src/game/generator.real.test.ts`. Expected: PASS. If a species fails, fix the generator, not the test, unless the dataset itself is broken; report that to Colton as a dataset quirk.
- [x] **Step 3: Update the docs.**
  - `CLAUDE.md`: an `src/gm/` entry (the provider is in the shell, the result is held in memory and lost on reload, `SheetView.saved`, sending a Mega gives its normal form), and a line in Layout naming `generator*.ts` under `src/game/`.
  - The roadmap's Phase 4 and decisions log: Legendaries use 20/60/20 now; the Random and Optimized modes; Happiness 2 and Loyalty 1; the excluded list; editable results; a Mega sent to the Box arrives as its normal form; one at a time (all Colton, 2026-12-16).
- [x] **Step 4: Full check:** `npm test && npm run lint && npm run build`. Expected: all pass. Then `npm run preview` and a browser pass with `playwright-core` driving the installed Edge: generate blank/blank, Pikachu at Rookie in both modes, and Mewtwo at Expert. Edit a value, send to the Box, and open the sheet from the link.
- [x] **Step 5: Commit** `test(gm): real-data generator sweep; docs: phase 4 notes`, staging `src/game/generator.real.test.ts`, `CLAUDE.md`, the roadmap and this plan by path.
