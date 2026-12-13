# Phase 3b-2: Battle Forms and Battle Bond Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every battle form (48 Megas, Primal, Ultra Burst, Battle Bond Greninja, Crown) switches on and off from the Pokémon sheet. Megas spend the trainer's Key Stone charges and ask "Stay Mega?" each round. The party Battle Bond cap applies, with a lead picker on the trainer sheet, and a Pokémon ranked past its trainer gets a warning.

**Architecture:**
- **Data build:** a named fix list in `scripts/data/` corrects Latios's Mega Stone and where Ultra Burst comes from.
- **Logic:** pure functions in `src/game/battleForms.ts` (options, locks, on/off, Stay Mega, New battle) and `src/game/bond.ts` (party standings).
- **Model:** while a form is on, the Pokémon's `speciesId` *is* the form, and `battleForm` remembers what to go back to.
- **Save:** one new action, `updatePokemonWithTrainer`, writes the Pokémon and the trainer in one go, so a Mega charge is never spent without the Mega.
- **Screens:** a Battle form row in the Combat panel, the capped level in the Bond section, and a lead picker in the trainer's Team section.

**Tech Stack:** React 19, react-router 8 (hash router), TypeScript ~6, CSS modules, Vitest + Testing Library + jsdom, zod v4. No new dependencies.

**Spec:**
- `docs/superpowers/specs/2026-12-13-phase-3b2-battle-forms-design.md`: the design Colton approved on 2026-12-13. It is the authority for this plan.
- `docs/superpowers/specs/2026-12-11-phase-3-sheet-fields.md` §1 "Battle Bond" and §3 "Battle forms".

## Global Constraints

- **No magic numbers.** Every rule value is a named export in `src/rules/`, with a corebook page comment (or "Colton, date"), and is imported wherever it's used. ESLint forbids number literals other than 0, 1 and -1 in `src/game/**`.
- **Rules questions** the spec doesn't answer go to Colton. Never guess. Form and evolution behaviour is Colton's call (`src/rules/forms.ts`).
- Dataset records are keyed by `_id`. Never edit `Pokerole-Data/`.
- **Committing:**
  - Stage exact paths only; never `git add -A` or `git add .`.
  - Never stage `README.md` or the corebook PDF.
  - End every commit message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Old saves:** every new save field is optional or zod-defaulted. The save version stays 1.
- **The screen:** only `<main>` scrolls. Never put a `mask-image` or `filter` on the scroller. Phone layout uses `@container (max-width: 600px)`.
- **App tests:** `renderApp(hash)` is async. User events run outside `act`. Use `useFixtureData()` (it has Snover, Abomasnow, Mega Abomasnow and Abomasite). Use `useRealData()` only for Pokémon the fixtures lack, as `src/sheet/SheetForms.test.tsx` does. `readSave()` throws until a save exists, so call it inside `waitFor`.
- **Party:** the Pokémon whose `slot.area === 'party'`, in `slot.index` order.
- **Copy** is quoted in the tasks; match it exactly.
- Work on a new branch `phase-3b2-battle-forms` from `main` (the design doc and this plan are already on `main`).

## Review Focus

1. **Mega on, take damage, gain a status, Mega off**: the original form's damage, Will (minus the 1 spent) and statuses are back exactly, its attribute points and ability are restored, and the Mega's damage is dropped. Pinned in Task 2: `switchOff restores the original form exactly`, and in Task 6: `Switch off brings back the original form`.
2. **A Mega switch pressed when it can't pay** (no trainer, no Key Stone, 0 charges, 0 Will): nothing changes and no charge or Will is spent. Pinned in Task 2's `formLock` tests, in Task 4: `a null change writes nothing`, and in Task 6: `no Will left locks the Mega`.
3. **Ties at the top Battle Bond level**: one holds it, the rest are capped one below; picking another lead swaps them; a lead who left the party or dropped below the top is ignored. Pinned in Task 3's `bondStandings` tests and Task 5: `the lead picker swaps the holder`.
4. **New round or New battle while transformed**: 0 charges ends the Mega with a message; New battle ends Mega and Ultra Burst but leaves Primal, Crown and Battle Bond Greninja on. Pinned in Task 2's `newRoundForm` / `newBattleForm` tests and Task 7's app tests.
5. **An old save** with no `battleForm` and a trainer with no `battleBondLead` loads, and isn't rewritten. Pinned in Task 4: `a save from before battle forms loads unchanged`.

---

### Task 1: Dataset fixes in the data build

**Files:**
- Create: `scripts/data/fixes.ts`
- Modify: `scripts/data/evolutions.ts`, `scripts/data/evolutions.test.ts`, `src/data/types.ts` (warning kind), `scripts/build-data.test.ts`

**Interfaces:**
- Produces, in `scripts/data/fixes.ts`:
  - `export interface EvolutionFix { from: string; to: string; /** The fix applies only while the edge still has these values. */ when: Partial<EvolutionEdge>; /** Edges that replace it. */ replace: EvolutionEdge[]; why: string }`
  - `export const EVOLUTION_FIXES: readonly EvolutionFix[]` with two entries:
    - `latios` → `latios-mega-form`, `when: { item: 'Latiasite' }`, replaced by the same edge with `item: 'Latiosite'`.
    - `necrozma` → `necrozma-ultra-burst-form`, `when: { kind: 'Special' }`, replaced by `{ from: 'necrozma-dusk-mane-form', to: 'necrozma-ultra-burst-form', kind: 'Special' }` and the same from `necrozma-dawn-wings-form`.
- `buildEvolutionFamilies(d: Dataset, fixes: readonly EvolutionFix[] = EVOLUTION_FIXES)`: fixes apply to the merged edges, before families are built.
  - A fix whose `from` Pokémon isn't in the dataset is skipped silently (the fixture dataset has no Latios).
  - A fix whose edge is missing, or doesn't match `when`, adds a warning `{ kind: 'stale-fix', from: fix.from, ref: fix.to }`.
- `BuildWarning.kind` gains `'stale-fix'`, commented "A dataset fix no longer applies; remove it from `scripts/data/fixes.ts`."

- [ ] **Step 1: Write the failing tests.** In `evolutions.test.ts`, with the fixture data and a test fix on the Abomasnow Mega edge:
  - `a fix replaces the edge it matches`: fix `{ from: 'abomasnow', to: 'abomasnow-mega-form', when: { item: 'Abomasite' }, replace: [{ from: 'abomasnow', to: 'abomasnow-mega-form', kind: 'Mega', item: 'Fixed Stone' }] }` → that edge's `item` is `'Fixed Stone'`, and there's no `stale-fix` warning.
  - `a fix that no longer matches warns`: the same fix with `when: { item: 'Wrong' }` → the edge is unchanged, and the warnings contain `{ kind: 'stale-fix', from: 'abomasnow', ref: 'abomasnow-mega-form' }`.
  - `a fix for a Pokémon not in the dataset is skipped`: `from: 'latios'` → no warning.
  - `a fix can move an edge to new sources`: replace the Mega edge with one from `snover` → `edges` has `snover → abomasnow-mega-form` and no `abomasnow → abomasnow-mega-form`.
  - In `scripts/build-data.test.ts`'s real-dataset test: the `latios → latios-mega-form` edge has `item: 'Latiosite'`; `necrozma-ultra-burst-form` has edges from `necrozma-dusk-mane-form` and `necrozma-dawn-wings-form`, and none from `necrozma`; and there's no `stale-fix` warning.
- [ ] **Step 2: Run** `npx vitest run scripts/data/evolutions.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `fixes.ts` and the fix step in `buildEvolutionFamilies`.
- [ ] **Step 4: Run** `npm test` and `npm run lint`. Expected: green.
- [ ] **Step 5: Commit:** `feat(data): fix Latios's Mega Stone and where Ultra Burst comes from`.

### Task 2: Battle form rules and logic

**Files:**
- Modify: `src/rules/forms.ts`, `src/rules/forms.test.ts`, `src/rules/items.ts`, `src/rules/index.ts` (if it re-exports by name), `src/game/pokemonSheet.ts` (the `battleForm` field)
- Create: `src/game/battleForms.ts`, `src/game/battleForms.test.ts`

**Interfaces:**
- Produces, in `src/rules/forms.ts` (Colton, 2026-12-11 unless noted):
  - `export type BattleFormKind = 'mega' | 'primal' | 'ultra-burst' | 'battle-bond' | 'crown'`
  - `export interface SwitchForm { kind: Exclude<BattleFormKind, 'mega'>; /** Item `_id` it must hold. */ unlockItemId?: string }`
  - `export const SWITCH_FORMS: Readonly<Record<string, SwitchForm>>`: `groudon-primal-form` and `kyogre-primal-form` → `primal`; `necrozma-ultra-burst-form` → `ultra-burst`, `unlockItemId: 'ultranecrozium-z'`; `greninja-battle-bond-form` → `battle-bond`; `zacian-crown-form` and `zamazenta-crown-form` → `crown`.
  - `export const SWITCH_FORM_IDS: readonly string[] = Object.keys(SWITCH_FORMS)` (replaces the literal list; the Dex's Add to Box check keeps working).
  - `export const SEPARATE_TRACK_KINDS: readonly BattleFormKind[] = ['mega', 'primal', 'ultra-burst']`
  - `export const NEW_BATTLE_ENDS_KINDS: readonly BattleFormKind[] = ['mega', 'ultra-burst']` (Colton, 2026-12-13).
  - `export const MEGA_BY_MOVE: Readonly<Record<string, string>> = { 'rayquaza-mega-form': 'dragon-ascent' }`: Megas that need a known move instead of a stone.
- Produces, in `src/rules/items.ts` (p.622): `MEGA_CHARGE_COST = 1`, `MEGA_WILL_COST = 1`, `STAY_MEGA_CHARGE_COST = 1`.
- Produces, in `src/game/pokemonSheet.ts`:
  - `export interface BattleFormState { kind: BattleFormKind; base: { speciesId: string; speciesName: string; attributePoints: Record<PokemonAttribute, number>; ability: string }; baseTrack: { damage: number; lethalDamage: number; willSpent: number; statuses: StatusCondition[] } | null; stayPending: boolean }`
  - `PokemonSheet.battleForm?: BattleFormState`: absent when no form is on.
- Produces, in `src/game/battleForms.ts`:
  - `export interface BattleFormOption { formId: string; kind: BattleFormKind; itemName: string | null; moveId: string | null }`
  - `export function battleFormOptions(speciesId: string, family: EvolutionFamily | undefined, items: readonly ItemRecord[]): BattleFormOption[]`
    - Megas: edges `kind: 'Mega'` from `speciesId`. `itemName` is the edge's `item` (or null); `moveId` is `MEGA_BY_MOVE[to]` (or null).
    - Others: edges from `speciesId` whose `to` is in `SWITCH_FORMS`. `itemName` is the unlock item's `Name` from `items` (or the id when it's missing). `moveId` is null.
  - `export type FormLock = { reason: 'item'; itemName: string } | { reason: 'move'; moveId: string } | { reason: 'no-key-stone' } | { reason: 'no-charges' } | { reason: 'no-will' } | { reason: 'bond-level' } | { reason: 'bond-used' }`
  - `export interface FormContext { heldItemName: string; moveIds: readonly string[]; trainer: TrainerSheet | undefined; currentWill: number; battleBond: number; battleBondUsed: boolean }`. `heldItemName` is `itemRefText(heldItem, items)`; `battleBond` is the capped level.
  - `export function formLock(option: BattleFormOption, ctx: FormContext): FormLock | null`. The first failing check wins, in this order:
    - `mega`: item (compared with `normalizeName`) or move, then trainer missing or Key Stone not owned (`no-key-stone`), then charges < `MEGA_CHARGE_COST`, then `currentWill` < `MEGA_WILL_COST`.
    - `ultra-burst`: the item.
    - `battle-bond`: `battleBond` < `BATTLE_BOND_TRANSFORM_LEVEL`, then `battleBondUsed`.
    - `primal` and `crown`: never locked.
  - `export function switchOn(sheet: PokemonSheet, form: PokemonRecord, kind: BattleFormKind): PokemonSheet`. With a form already on, it returns `sheet` unchanged. Otherwise:
    - It remembers `base` from the sheet.
    - Separate-track kinds: `baseTrack` is the current damage, lethal damage, spent Will (+ `MEGA_WILL_COST` for `mega`) and statuses, and the sheet's own become 0 / 0 / 0 / [].
    - `battle-bond`: `baseTrack: null`; damage, lethal damage and spent Will become 0, statuses [], and `combat.battleBondUsed: true`.
    - `crown`: `baseTrack: null`; nothing else changes.
    - Then `changeSpecies(sheet, form, ability)` (from `evolution.ts`), where `ability` is the current one if the form has it, else the form's first ability. `stayPending: false`. `formBuilds` is untouched.
  - `export function switchOff(sheet: PokemonSheet): PokemonSheet`. It restores `base` (species, name, points, ability) and, when `baseTrack` isn't null, the track. It drops `battleForm` (the key is removed, not set to undefined). Without a form on, it returns `sheet` unchanged.
  - `export function spendMegaCharges(trainer: TrainerSheet | undefined, n: number): TrainerSheet | null`: null when there's no trainer, no Key Stone, or fewer than `n` charges.
  - `export function newRoundForm(sheet: PokemonSheet, trainer: TrainerSheet | undefined): { sheet: PokemonSheet; ended: boolean }`. It resets the round (`newRound`), then:
    - On a Mega with a charge to spend (`spendMegaCharges(trainer, STAY_MEGA_CHARGE_COST) !== null`), it sets `stayPending: true`.
    - On a Mega without one, it switches off, with `ended: true`.
    - Anything else stays as it is.
  - `export function stayMega(sheet: PokemonSheet, trainer: TrainerSheet | undefined): { sheet: PokemonSheet; trainer: TrainerSheet } | null`: spends `STAY_MEGA_CHARGE_COST` and clears `stayPending`. Null when it can't pay or there's no pending question.
  - `export function newBattleForm(sheet: PokemonSheet): { sheet: PokemonSheet; ended: boolean }`: switches off when the kind is in `NEW_BATTLE_ENDS_KINDS`, then applies `newBattle` to `combat`.

- [ ] **Step 1: Write the failing tests.**
  - In `forms.test.ts`: `every unlock item and Mega move exists in the dataset`. Read the `_id`s of `Pokerole-Data/v3.0/Items` and `Moves` the way `datasetIds()` reads the Pokédex. Every `unlockItemId` is an item, and every `MEGA_BY_MOVE` value is a move. The existing tests keep passing with the derived `SWITCH_FORM_IDS`.
  - In `battleForms.test.ts`, build `PokemonRecord`s inline as `pokemonSheet.test.ts` does: Abomasnow (abilities Snow Warning, Soundproof), Mega Abomasnow (Snow Warning; one `Max` attribute lower than Abomasnow's, to test trimming), Greninja and Battle Bond Greninja, Zacian and Crowned Zacian. Families are inline, as in `evolution.test.ts`.
    - `battleFormOptions finds Megas with their stone`: Abomasnow → `[{ formId: 'abomasnow-mega-form', kind: 'mega', itemName: 'Abomasite', moveId: null }]`. A family with two Mega edges gives two options. Snover → `[]`.
    - `Rayquaza's Mega needs Dragon Ascent`: an edge `{ from: 'rayquaza', to: 'rayquaza-mega-form', kind: 'Mega', special: 'Learning Dragon Ascent' }` → `itemName: null, moveId: 'dragon-ascent'`.
    - `battleFormOptions finds switch forms by the rules table`: Greninja → `battle-bond`. Dusk Mane with items containing `{ _id: 'ultranecrozium-z', Name: 'Ultranecrozium Z' }` → `ultra-burst, itemName: 'Ultranecrozium Z'`. Zacian → `crown`.
    - `formLock checks a Mega in order`:
      - held `''` → `{ reason: 'item', itemName: 'Abomasite' }`
      - held `' abomasite'`, no trainer → `no-key-stone`
      - a trainer whose Key Stone isn't owned → `no-key-stone`
      - owned with 0 charges → `no-charges`
      - 1 charge, `currentWill: 0` → `no-will`
      - 1 charge, Will 1 → `null`
    - `formLock: Rayquaza needs the move`: `moveIds: []` → `{ reason: 'move', moveId: 'dragon-ascent' }`.
    - `formLock: Battle Bond needs level 5 unused`: level 4 → `bond-level`; level 5 and used → `bond-used`; level 5 unused → `null`.
    - `formLock: Primal and Crown are never locked`.
    - `switchOn a Mega keeps the original's track apart`. The sheet has damage 3, willSpent 1, statuses `['Poison']`, ability Soundproof. After `switchOn`:
      - `battleForm.baseTrack` is `{ damage: 3, lethalDamage: 0, willSpent: 2, statuses: ['Poison'] }`.
      - The sheet has damage 0, willSpent 0, statuses `[]`, speciesId `'abomasnow-mega-form'` and ability `'Snow Warning'`.
    - `switchOn trims points to the form's limits`.
    - `switchOff restores the original form exactly`. Switch on, take 4 damage and a Burn, then switch off. The result equals the sheet before switching on, except willSpent is +1, and it has no `battleForm` key. The trimmed points are back.
    - `switchOn Battle Bond heals and uses Battle Bond; switchOff keeps the heal`.
    - `Crown shares the track`: damage stays through on and off.
    - `switchOn with a form already on changes nothing`, and `switchOff with none changes nothing`.
    - `formBuilds are untouched by a battle form`.
    - `spendMegaCharges`: no trainer, not owned and 0 charges → null; 3 charges, n 1 → 2.
    - `newRoundForm asks to stay Mega when a charge is left`: `stayPending: true`, `ended: false`, actions 0.
    - `newRoundForm ends a Mega with no charges`: `ended: true`, back to Abomasnow.
    - `newRoundForm leaves Primal alone`.
    - `stayMega spends a charge and clears the question`: charges 3 → 2. With 0 charges → null.
    - `newBattleForm ends Mega and Ultra Burst only`: Mega → off, `ended: true`, `battleBondUsed: false`, actions 0. Crown → still on, `ended: false`.
- [ ] **Step 2: Run** `npx vitest run src/game/battleForms.test.ts src/rules/forms.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the rules and `battleForms.ts`.
- [ ] **Step 4: Run** `npm test` and `npm run lint`. Expected: green.
- [ ] **Step 5: Commit:** `feat(game): battle form switches, locks and Stay Mega logic`.

### Task 3: Party Battle Bond standings, the trainer's lead, rank check

**Files:**
- Modify: `src/game/bond.ts`, `src/game/bond.test.ts`, `src/game/trainerSheet.ts`, `src/game/trainerSheet.test.ts`, `src/save/slots.ts`, `src/trainer/TeamList.tsx` (use `partyMembers`)

**Interfaces:**
- Produces, in `src/save/slots.ts`: `export function partyMembers(pokemon: readonly PokemonSheet[]): PokemonSheet[]`: party slots in `slot.index` order. `TeamList`'s `useParty` uses it.
- Produces, in `src/game/bond.ts`:
  - `export interface BondStanding { level: number; uncapped: number; inBox: boolean; /** The party's holder, when this one is capped below it. */ cappedBy: string | null }`
  - `export function bondHolder(pokemon: readonly PokemonSheet[], lead: string | null): { uid: string; level: number } | null`: null when the top party level is 0. Otherwise it's the lead, if the lead is a party member at the top level, else the first party member at the top level.
  - `export function bondTies(pokemon: readonly PokemonSheet[]): string[]`: party uids at the top level, in party order (`[]` when the top is 0).
  - `export function bondStandings(pokemon: readonly PokemonSheet[], lead: string | null): Record<string, BondStanding>`. Box Pokémon get their own level, `inBox: true`. The holder gets its level. Other party members get `min(uncapped, top − 1)`, never below 0, with `cappedBy` set only when that's lower than their own.
- Produces, in `src/game/trainerSheet.ts`:
  - `TrainerSheet.battleBondLead: string | null`: `createTrainer()` gives null.
  - `export function rankedPastTrainer(rank: Rank, trainer: TrainerSheet | undefined): boolean`: true only with a trainer whose rank comes earlier in `RANKS`.

- [ ] **Step 1: Write the failing tests** in `bond.test.ts` (sheets from `createSheet` with `happiness`/`loyalty` set):
  - `the holder keeps the top level and the rest are capped one below`: party at 3, 3 and 2 → `[3, 2, 2]`. The second is `cappedBy` the first; the third isn't capped (`cappedBy: null`).
  - `the lead picks who holds a tie`: lead = the second → `[2, 3, 2]`.
  - `a lead not tied at the top, or not in the party, is ignored`.
  - `a boxed Pokémon keeps its own level`: box at 5 with the party top at 5 → 5, `inBox: true`.
  - `nobody bonded means no cap`: all 0 → all 0, `bondHolder` null, `bondTies` `[]`.
  - `a cap never goes below 0`: top 1 → others 0.
  - `bondTies lists the party at the top level in party order`.
  - In `trainerSheet.test.ts`:
    - `rankedPastTrainer`: Ace vs a Rookie trainer → true; Rookie vs Rookie → false; any rank with no trainer → false.
    - `a new trainer has no Battle Bond lead`.
- [ ] **Step 2: Run** `npx vitest run src/game/bond.test.ts src/game/trainerSheet.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` and `npm run lint`. Expected: green.
- [ ] **Step 5: Commit:** `feat(game): party Battle Bond cap and ranked-past-trainer check`.

### Task 4: Save schema and the combined write

**Files:**
- Modify: `src/save/types.ts`, `src/save/types.test.ts`, `src/save/SaveContext.ts`, `src/save/SaveProvider.tsx`, `src/save/SaveProvider.test.tsx`

**Interfaces:**
- Consumes: `BattleFormState` (Task 2), `TrainerSheet.battleBondLead` (Task 3).
- Produces:
  - `sheetSchema.battleForm`: optional, strict like the rest (`kind` from the five kinds, `base` with `attributePointsSchema`, `baseTrack` nullable with statuses from `STATUS_CONDITIONS`, `stayPending: boolean`).
  - `trainerSchema.battleBondLead: z.string().nullable().default(null)`.
  - On `SaveApi`: `updatePokemonWithTrainer(uid: string, change: (sheet: PokemonSheet, trainer: TrainerSheet | undefined) => { sheet: PokemonSheet; trainer?: TrainerSheet } | null): void`. It's one write. A null result writes nothing. An omitted `trainer` leaves the trainer as it is. A returned `trainer` is ignored when the save has none.

- [ ] **Step 1: Write the failing tests.**
  - `types.test.ts`:
    - `a save from before battle forms loads unchanged`: a sheet with no `battleForm` and a trainer with no `battleBondLead` parse. The trainer gets `battleBondLead: null`, and the sheet has no `battleForm` key.
    - `a sheet in a battle form round-trips`.
    - `a battle form of an unknown kind is refused`.
  - `SaveProvider.test.tsx`:
    - `updatePokemonWithTrainer writes both in one change`: the stored save has the new sheet and trainer.
    - `a null change writes nothing`: the store's save isn't called again.
- [ ] **Step 2: Run** `npx vitest run src/save`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` and `npm run lint`. Expected: green.
- [ ] **Step 5: Commit:** `feat(save): battle form state, Battle Bond lead and a combined write`.

### Task 5: The sheet reads the party: capped Battle Bond, lead picker, rank warning

**Files:**
- Modify: `src/sheet/useSheet.ts`, `src/sheet/BondSection.tsx`, `src/sheet/CardSection.tsx`, `src/trainer/TeamList.tsx` (or a new `src/trainer/BondLead.tsx` it renders on the full sheet only)
- Create: `src/sheet/SheetBond.test.tsx`

**Interfaces:**
- Consumes: `bondStandings`, `bondTies`, `bondHolder` (Task 3); `rankedPastTrainer` (Task 3); `updatePokemonWithTrainer` (Task 4).
- Produces, on `SheetView`:
  - `trainer: TrainerSheet | undefined`
  - `bond: BondStanding`
  - `updateWithTrainer(change: (sheet: PokemonSheet, trainer: TrainerSheet | undefined) => { sheet: PokemonSheet; trainer?: TrainerSheet } | null): void`
  - `derived.battleBond` is now the capped level (`bond.level`), so the Battle Bond button follows the cap.
- **Copy:**
  - Bond section:
    - Capped: "Battle Bond level {level} (capped: {holder's display name} holds level {holder's level})".
    - In the box, with a level: "Battle Bond level {level} (in the box)".
    - Otherwise as today.
  - Card section, under Rank: "⚠ Ranked past its trainer ({trainer rank})".
  - Trainer Team section, full sheet only:
    - With 2+ tied: a select labelled "Battle Bond lead" listing the tied Pokémon by display name. Choosing one sets `trainer.battleBondLead` to its uid.
    - Otherwise, when a holder exists: "Battle Bond lead: {name}, level {level}".

- [ ] **Step 1: Write the failing tests** in `SheetBond.test.tsx` (fixture data, seeded sheets):
  - `a capped party Pokémon shows who holds the level`: two party Snover at Happiness 5 / Loyalty 5. The second's sheet says "Battle Bond level 4 (capped: Snover holds level 5)". Give the first a nickname so the names differ. The second has no Battle Bond button.
  - `a boxed Pokémon shows its own level`: "Battle Bond level 5 (in the box)".
  - `the lead picker swaps the holder`: on `#/box/trainer`, choose the second in "Battle Bond lead". `trainer.battleBondLead` is its uid, and the first's sheet now shows capped.
  - `no tie shows the lead as text`.
  - `a Pokémon ranked above its trainer shows a warning`: Ace with a Rookie trainer shows "⚠ Ranked past its trainer (Rookie)". Without a trainer there's no warning.
- [ ] **Step 2: Run** `npx vitest run src/sheet/SheetBond.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` and `npm run lint`. Expected: green.
- [ ] **Step 5: Commit:** `feat(sheet): party Battle Bond cap, lead picker and rank warning`.

### Task 6: The Battle form row

**Files:**
- Create: `src/sheet/BattleForms.tsx`, `src/sheet/battleFormText.ts`, `src/sheet/SheetBattleForms.test.tsx`, `src/sheet/SheetBattleFormsReal.test.tsx`
- Modify: `src/sheet/CombatPanel.tsx`, `src/sheet/SpeciesChange.tsx`, `src/sheet/sheet.module.css`

**Interfaces:**
- Consumes: `battleFormOptions`, `formLock`, `switchOn`, `switchOff`, `spendMegaCharges` (Task 2); `SheetView.trainer`, `bond`, `updateWithTrainer` (Task 5).
- Produces:
  - `src/sheet/battleFormText.ts`: `export function lockText(lock: FormLock, moveName: (id: string) => string): string`, giving:
    - "Needs {item} held"
    - "Needs to know {move}"
    - "Needs a trainer with a Key Stone"
    - "No Mega charges left"
    - "Needs {MEGA_WILL_COST} Will"
    - "Needs Battle Bond level {BATTLE_BOND_TRANSFORM_LEVEL}"
    - "Battle Bond already used this battle"
  - `BattleForms` (rendered in the Combat panel, above New round), a group labelled "Battle form", shown only when the species has an option or a form is on:
    - **No form on:** a button per option, except `battle-bond` (named after the form's Dex name). A locked one is disabled, with its `lockText` beside it.
    - **Pressing a Mega:** `updateWithTrainer((s, t) => { const paid = spendMegaCharges(t, MEGA_CHARGE_COST); return paid && !s.battleForm ? { sheet: switchOn(s, form, 'mega'), trainer: paid } : null })`.
    - **Pressing any other form:** `update((s) => switchOn(s, form, kind))`.
    - **Form on:** "In {form name}" and a **Switch off** button (`update(switchOff)`).
    - The form record comes from `use(loadPokemon(file))` inside a Suspense-wrapped child per option.
  - **Greninja:** when the species has a `battle-bond` option, the existing Battle Bond button turns the form on (`switchOn(s, form, 'battle-bond')`) instead of the plain heal, and shows the same Battle Bond message.
  - **Status messages** (role="status"; `name` is the display name before the change):
    - "{name} Mega Evolved into {form}!"
    - "{name} changed into {form}!"
    - "{name} is back to normal."
  - `SpeciesChange` shows no Evolve or Change Form buttons while `sheet.battleForm` is set.

- [ ] **Step 1: Write the failing tests.**
  - `SheetBattleForms.test.tsx` (fixture data; Abomasnow with ability Soundproof):
    - `the Mega switch is locked until Abomasite is held`: "Needs Abomasite held", and the button is disabled.
    - `with the stone but no trainer it needs a Key Stone`.
    - `Mega Evolving spends a charge and a Will and starts full`:
      - Seed a trainer with a Key Stone at 10, and the Pokémon holding Abomasite with damage 2.
      - Press "Abomasnow (Mega Form)" (the fixture's Dex name).
      - The trainer's charges are 9.
      - The sheet's `speciesId` is `'abomasnow-mega-form'`, damage 0, and `battleForm.baseTrack` is `{ damage: 2, lethalDamage: 0, willSpent: 1, statuses: [] }`.
      - "Evolve" and "Change Form" are gone.
    - `Switch off brings back the original form`: speciesId `'abomasnow'`, damage 2, willSpent 1, ability `'Soundproof'`, and no `battleForm`.
    - `no Will left locks the Mega`: "Needs 1 Will".
  - `SheetBattleFormsReal.test.tsx` (`useRealData()`):
    - `Greninja's Battle Bond button turns it into Battle Bond Greninja`: party Greninja at Happiness 5 / Loyalty 5, with damage. After the press, `speciesId` is `'greninja-battle-bond-form'`, damage 0 and `battleBondUsed` true.
    - `Dusk Mane Necrozma bursts with Ultranecrozium Z and switches back to Dusk Mane`.
- [ ] **Step 2: Run** `npx vitest run src/sheet/SheetBattleForms.test.tsx src/sheet/SheetBattleFormsReal.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` and `npm run lint`. Expected: green.
- [ ] **Step 5: Commit:** `feat(sheet): battle form switches in the Combat panel`.

### Task 7: Stay Mega and New battle

**Files:**
- Modify: `src/sheet/CombatPanel.tsx`
- Create: `src/sheet/SheetStayMega.test.tsx`

**Interfaces:**
- Consumes: `newRoundForm`, `stayMega`, `newBattleForm`, `switchOff` (Task 2); `updateWithTrainer` (Task 5).
- **Behaviour:**
  - **New round:** `updateWithTrainer((s, t) => ({ sheet: newRoundForm(s, t).sheet }))`. Before calling, if the sheet is a Mega and `spendMegaCharges(trainer, STAY_MEGA_CHARGE_COST)` is null, show "Out of Mega charges: {name} is back to normal."
  - **While `battleForm.stayPending`:** a group labelled "Stay Mega?" with the text "Spend 1 Mega charge to stay Mega?" and **Yes** / **No**.
    - Yes: `updateWithTrainer((s, t) => stayMega(s, t))`.
    - No: `update(switchOff)` and "{name} is back to normal."
  - **New battle:** `update((s) => newBattleForm(s).sheet)`. When it ended a form, show "{name} is back to normal."

- [ ] **Step 1: Write the failing tests** (fixture data; seed the Pokémon already Mega with `switchOn`, and a trainer with a Key Stone):
  - `New round on a Mega asks to stay; Yes spends a charge`: charges 5 → 4, still Mega, and the question is gone.
  - `No ends the Mega`.
  - `New round with no charges ends the Mega and says so`.
  - `the Stay Mega question is still there after a reload`.
  - `New battle ends a Mega`.
- [ ] **Step 2: Run** `npx vitest run src/sheet/SheetStayMega.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` and `npm run lint`. Expected: green.
- [ ] **Step 5: Commit:** `feat(sheet): Stay Mega on New round; New battle ends Mega and Ultra Burst`.

### Task 8: Docs and a browser check

**Files:**
- Modify: `CLAUDE.md`:
  - `src/sheet/`: battle forms live in the Combat panel. `SheetView` carries `trainer`, `bond` and `updateWithTrainer`.
  - `src/save/`: `updatePokemonWithTrainer`.
  - `src/game/battleForms.ts` and `bond.ts`.
  - `src/rules/forms.ts`: `SWITCH_FORMS` replaces the switch list.
  - "Dataset quirks": the Latiosite and Ultra Burst fixes in `scripts/data/fixes.ts`, and the `stale-fix` warning.
- Modify: `docs/superpowers/specs/2026-12-11-phase-3-sheet-fields.md` §7: mark 3b-2 as built.

- [ ] **Step 1:** Run `npm run build`. Expected: no errors and no `stale-fix` warning.
- [ ] **Step 2:** Run `npx vite preview --port 4173 --strictPort` in the background. Take headless Edge screenshots at 1280×900 and 390×844:
  - A Mega Charizard X sheet (Combat panel with the Battle form row and the Stay Mega question).
  - A locked Rayquaza.
  - Battle Bond Greninja.
  - The trainer sheet's Team section with a lead picker.

  Check that the row reads well inside the glass on both sizes. Stop the preview server by its pid.
- [ ] **Step 3:** Update the docs.
- [ ] **Step 4:** Run `npm test` and `npm run lint`. Expected: green.
- [ ] **Step 5: Commit:** `docs: phase 3b-2 notes`.
