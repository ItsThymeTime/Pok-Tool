# Phase 3b-1: Trainer Sheet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each save holds one trainer with the full corebook trainer sheet. A compact card heads the Box screen and opens the full sheet at `#/box/trainer`.

**Architecture:**
- **Rules:** new values go in `src/rules/`.
- **Logic:** the budget logic common to both sheets moves into `src/game/budget.ts`. Trainer logic is pure functions in `src/game/trainerSheet.ts`.
- **Storage:** the save gains an optional `trainer`, with `createTrainer` and `updateTrainer` actions on `useSave()`.
- **Screens:** under `src/trainer/`, reusing the Pokémon sheet's `Stepper`, budget heading, add-row and skill-roll pieces, which are moved out into shared files first.

**Tech Stack:** React 19, react-router 8 (hash router), TypeScript ~6, CSS modules, Vitest + Testing Library + jsdom, zod v4. No new dependencies.

**Spec:**
- `docs/superpowers/specs/2026-12-12-phase-3b1-trainer-sheet-design.md`: the design Colton approved on 2026-12-12. It is the authority for this plan.
- `docs/superpowers/specs/2026-12-11-phase-3-sheet-fields.md` §2: the trainer field list.

## Global Constraints

- **No magic numbers.** Every rule value is a named export in `src/rules/`, with a corebook page comment, and is imported wherever it's used. ESLint forbids number literals other than 0, 1 and -1 in `src/game/**`. UI limits (picture size) are not rules: they go in `src/trainer/limits.ts`.
- **Rules questions** the spec doesn't answer go to Colton. Never guess.
- Dataset records are keyed by `_id`. Never edit `Pokerole-Data/`.
- **Committing:**
  - Stage exact paths only; never `git add -A` or `git add .`.
  - Never stage `README.md` or the corebook PDF.
  - End every commit message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **The screen:** only `<main>` scrolls. Never put a `mask-image` or `filter` on the scroller. Phone layout uses `@container (max-width: 600px)`.
- **App tests:** `renderApp(hash)` is async. User events run outside `act`. Use `useFixtureData()`. Mock dice with `vi.spyOn(Math, 'random')`. `readSave()` throws until a save exists, so call it inside `waitFor`.
- **Party:** until 3c, the party is the Pokémon whose `slot.area === 'party'`, in `slot.index` order. Nothing in this plan moves Pokémon between the party and the boxes.
- **Wording** matches the Pokémon sheet: "N points left" / "over by N", and the three refusal messages in `src/sheet/Stepper.tsx`.
- Work on a new branch `phase-3b1-trainer-sheet` from `main`. Before Task 1, commit the design doc and this plan there.

## Review Focus

1. **An existing save with no trainer** loads, the Box shows "No trainer yet", and nothing is written until the player presses Create trainer. Pinned in Task 3: `a save without a trainer loads and stays without one`, and in Task 5: `the Box shows No trainer yet and Create trainer opens the sheet`.
2. **Lowering age or rank after spending points** (Adult → Child, Expert → Rookie): each budget shows "over by N", + is refused, − works, and no stored value changes. Pinned in Task 2: `a lower age keeps points and blocks +`, and in Task 6: `lowering the age shows over by N`.
3. **Max HP or Will dropping below what was taken** (Vitality lowered after damage): current shows 0, never negative, and the first + step shows. Pinned in Task 2: `current HP never goes below 0 when max HP drops`.
4. **A party member whose species left the dataset**: the team still lists it by saved name with "HP ?", and the card doesn't crash. Pinned in Task 8: `a party member missing from the dataset is listed by name`.
5. **A picture that can't be read**: shows "That picture couldn't be read." and leaves the stored picture alone. Pinned in Task 9: `an unreadable picture shows a message and keeps the old one`.

---

### Task 1: Shared budget logic

Pure refactor: the Pokémon sheet behaves exactly as before.

**Files:**
- Create: `src/game/budget.ts`, `src/game/budget.test.ts`
- Modify: `src/game/pokemonSheet.ts` (use and re-export the shared pieces), `src/sheet/Stepper.tsx` (type import)

**Interfaces:**
- Produces, in `src/game/budget.ts`:
  - `export type Refusal = 'no-points' | 'at-limit' | 'at-minimum'`
  - `export type ChangeResult<T> = { ok: true; sheet: T } | { ok: false; reason: Refusal }`
  - `export interface Budget { total: number; spent: number; left: number }`
  - `export function budget(total: number, spent: number): Budget`
  - `export function sum(values: number[]): number`
  - `export function record<K extends string, V>(keys: readonly K[], value: (key: K) => V): Record<K, V>`
  - `export function stepRefusal(current: number, added: number, left: number, cap: number, delta: 1 | -1): Refusal | null`: the existing `step` from `pokemonSheet.ts` (budget checked before cap).
  - `export const refuse = <T>(reason: Refusal): ChangeResult<T>`
- `pokemonSheet.ts` keeps exporting `Budget` and `ChangeResult` (now `ChangeResult<PokemonSheet>`) so no other file changes its imports.
- `Stepper`'s `onStep` returns `ChangeResult<unknown> | void`, and `Refusal` comes from `budget.ts`.

- [ ] **Step 1: Write the failing tests** in `budget.test.ts`:
  - `budget reports what's left, negative when over`: `budget(10, 4)` → `{ total: 10, spent: 4, left: 6 }`; `budget(2, 5).left` → `-3`.
  - `stepRefusal checks the budget before the cap`: `stepRefusal(5, 2, 0, 5, 1)` → `'no-points'`; `stepRefusal(5, 2, 3, 5, 1)` → `'at-limit'`; `stepRefusal(1, 0, 3, 5, -1)` → `'at-minimum'`; `stepRefusal(2, 1, 3, 5, 1)` → `null`.
- [ ] **Step 2: Run** `npx vitest run src/game/budget.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `budget.ts` by moving the code out of `pokemonSheet.ts`, then import it there.
- [ ] **Step 4: Run** `npm test` and `npm run lint`. Expected: all green, with no Pokémon sheet test changed.
- [ ] **Step 5: Commit:** `refactor(game): share budget and step logic between sheets`.

### Task 2: Trainer rules and the trainer sheet model

**Files:**
- Modify: `src/rules/characters.ts` (trainer attributes and skills), `src/rules/index.ts`, `src/rules/rules.test.ts`
- Create: `src/rules/items.ts` (potions, Key Stone), `src/game/trainerSheet.ts`, `src/game/trainerSheet.test.ts`

**Interfaces:**
- Produces, in `src/rules/` (each with its corebook page comment):
  - `TRAINER_ATTRIBUTES = ['Strength', 'Dexterity', 'Vitality', 'Insight'] as const` (p.22, p.42) and `type TrainerAttribute`.
  - `TRAINER_SKILL_GROUPS = { Fight: ['Brawl', 'Throw', 'Weapons', 'Evasion'], Survival: ['Alert', 'Athletic', 'Nature', 'Stealth'], Social: ['Empathy', 'Etiquette', 'Intimidate', 'Perform'], Knowledge: ['Crafts', 'Lore', 'Medicine', 'Science'] } as const` (p.42), `TRAINER_SKILLS` (all 16, flattened in that order) and `type TrainerSkill`.
  - In `items.ts`: `POTION_IDS = ['potion', 'super-potion', 'hyper-potion'] as const` with `type PotionId` (field list §2; their units come from the dataset's `HealthRestored`), and `KEY_STONE_CHARGES = 10` (p.622).
- Produces, in `src/game/trainerSheet.ts`:
  ```ts
  export type ItemRef = HeldItem; // from pokemonSheet: { kind: 'item'; itemId } | { kind: 'text'; text }
  export interface PocketEntry { item: ItemRef; quantity: number }
  export interface TrainerSheet {
    name: string; playerName: string; picture: string | null; // picture: a data URL
    rank: Rank; age: AgeGroup; money: number; league: string;
    damage: number; lethalDamage: number; willSpent: number;
    attributePoints: Record<TrainerAttribute, number>;
    socialPoints: Record<SocialAttribute, number>;
    skills: Record<TrainerSkill, number>;
    extraSkills: { name: string; value: number }[];
    natureId: string | null; concept: string;
    achievements: { text: string; done: boolean }[];
    bigPocket: PocketEntry[]; smallPocket: PocketEntry[];
    potions: Record<PotionId, number>;
    openPotion: { potionId: PotionId; unitsLeft: number } | null;
    badges: string[];
    keyStone: { owned: boolean; charges: number };
  }
  export interface TrainerDerived {
    attributes: Record<TrainerAttribute, number>; attributeCap: number;
    social: Record<SocialAttribute, number>;
    maxHp: number; currentHp: number; maxWill: number; currentWill: number;
    skillLimit: number; extraSkillDice: number;
    budgets: { attributes: Budget; social: Budget; skills: Budget };
  }
  export function createTrainer(): TrainerSheet
  export function deriveTrainer(t: TrainerSheet): TrainerDerived
  export function changeTrainerAttribute(t: TrainerSheet, attr: TrainerAttribute, delta: 1 | -1): ChangeResult<TrainerSheet>
  export function changeTrainerSocial(t: TrainerSheet, attr: SocialAttribute, delta: 1 | -1): ChangeResult<TrainerSheet>
  export function changeTrainerSkill(t: TrainerSheet, skill: TrainerSkill, delta: 1 | -1): ChangeResult<TrainerSheet>
  export function changeTrainerExtraSkill(t: TrainerSheet, index: number, delta: 1 | -1): ChangeResult<TrainerSheet>
  export function stepTrainerTrack(t: TrainerSheet, field: 'damage' | 'lethalDamage' | 'willSpent', delta: number): TrainerSheet
  export function setMoney(t: TrainerSheet, money: number): TrainerSheet
  export function stepPocketQuantity(t: TrainerSheet, pocket: 'bigPocket' | 'smallPocket', index: number, delta: 1 | -1): ChangeResult<TrainerSheet>
  export function stepPotionCount(t: TrainerSheet, id: PotionId, delta: 1 | -1): ChangeResult<TrainerSheet>
  export function openPotion(t: TrainerSheet, id: PotionId, units: number): ChangeResult<TrainerSheet>
  export function stepOpenPotion(t: TrainerSheet, delta: 1 | -1, units: number): ChangeResult<TrainerSheet>
  export function stepKeyStone(t: TrainerSheet, delta: 1 | -1): ChangeResult<TrainerSheet>
  export function rechargeKeyStone(t: TrainerSheet): TrainerSheet
  ```
- **Values the functions follow (spec "Numbers", "Defaults", "Backpack", "Key Stone"):**
  - `createTrainer`: rank `DEFAULT_TRAINER_RANK`, age `DEFAULT_TRAINER_AGE`, money `STARTING_MONEY`, all points 0, damage/Will 0, potions all 0, `openPotion` null, Key Stone `{ owned: false, charges: KEY_STONE_CHARGES }`, strings `''`, lists `[]`, `natureId` and `picture` null.
  - Attribute = `HUMAN_ATTRIBUTE_START` + points; cap `HUMAN_ATTRIBUTE_LIMIT`, + `CHAMPION_ATTRIBUTE_LIMIT_BONUS` for a Champion. Budget = `AGE_TABLE[age].attributePoints + RANK_TABLE[rank].attributePoints`.
  - Social: as the Pokémon sheet, with budget `AGE_TABLE[age].socialPoints + RANK_TABLE[rank].socialPoints`.
  - Skills: limit `RANK_TABLE[rank].skillLimit`; budget `RANK_TABLE[rank].skillPoints`, shared with extra skills.
  - Max HP = `maxHp(HUMAN_BASE_HP, Vitality)`, Max Will = `maxWill(Insight)`, each + `HIGH_RANK_BONUS.derivedStatBonus` at a rank in `HIGH_RANK_BONUS.ranks`; `extraSkillDice` = `HIGH_RANK_BONUS.extraSkillDice` there, else 0. Current = max(0, max − taken).
  - `stepTrainerTrack` clamps to 0..max (HP max for `damage`/`lethalDamage`, Will max for `willSpent`), stepping from the max when the stored value is above it, as `stepTrack` does.
  - `setMoney` clamps at 0 and drops fractions.
  - Pocket quantity: at least 1 (− at 1 → `'at-minimum'`), no upper limit.
  - Potion count: at least 0. `openPotion` refuses `'at-minimum'` when that count is 0; otherwise count − 1 and `openPotion = { potionId, unitsLeft: units }` (replacing any open one). `stepOpenPotion`: 0..units; refuses when nothing is open (`'at-minimum'`).
  - Key Stone charges 0..`KEY_STONE_CHARGES`. `rechargeKeyStone` sets `KEY_STONE_CHARGES`.

- [ ] **Step 1: Write the failing tests.** In `rules.test.ts`: `trainer skills are the 16 corebook skills in group order` (length 16, first `'Brawl'`, last `'Science'`); `KEY_STONE_CHARGES is 10`. In `trainerSheet.test.ts`:
  - `a new trainer starts with the defaults`: Rookie, Teen, money 2000, Key Stone not owned with 10 charges.
  - `a new Rookie Teen has HP 5, Will 4 and 4 attribute points`: `maxHp` 5, `maxWill` 4, `budgets.attributes.total` 4 (Teen 2 + Rookie 2), `budgets.social.total` 4, `budgets.skills.total` 10, `skillLimit` 2.
  - `a Master gets +3 HP, +3 Will and 2 extra skill dice`.
  - `a Champion can raise an attribute to 7`: `attributeCap` 7, and 5 for Rookie.
  - `spending past the attribute budget is refused`: four `changeTrainerAttribute(+1)` succeed, the fifth returns `{ ok: false, reason: 'no-points' }`.
  - `a lower age keeps points and blocks +`: an Adult with 8 attribute points spent, set to Child: `budgets.attributes.left` −6, + returns `'no-points'`, − succeeds, and `attributePoints` is unchanged by the age change.
  - `current HP never goes below 0 when max HP drops`: Vitality points 1 (max HP 6) and damage 6, then Vitality points back to 0 (max HP 5): `currentHp` 0; `stepTrainerTrack(t, 'damage', -1).damage` is `maxHp − 1`.
  - `money can't go negative`: `setMoney(t, -5).money` 0; `setMoney(t, 12.7).money` 12.
  - `opening a potion takes one from its count and fills the open bottle`: potions `{ potion: 2 }`, `openPotion(t, 'potion', 2)` → count 1, `{ potionId: 'potion', unitsLeft: 2 }`; with count 0 → `'at-minimum'`.
  - `the open potion steps between 0 and its units`.
  - `Key Stone charges stay between 0 and 10, and Recharge refills them`.
  - `a pocket entry's quantity can't go below 1`.
- [ ] **Step 2: Run** `npx vitest run src/rules src/game/trainerSheet.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the rules values and `trainerSheet.ts`, using `src/game/budget.ts`.
- [ ] **Step 4: Run** the same command, then `npx eslint src/game src/rules`. Expected: PASS and clean.
- [ ] **Step 5: Commit:** `feat(game): trainer sheet model, derived values and budgets`.

### Task 3: The trainer in the save

**Files:**
- Modify: `src/save/types.ts`, `src/save/SaveContext.ts`, `src/save/SaveProvider.tsx`
- Test: `src/save/types.test.ts`, `src/save/SaveProvider.test.tsx`

**Interfaces:**
- Consumes: `TrainerSheet`, `createTrainer` (Task 2).
- Produces:
  - `SaveData` gains `trainer?: TrainerSheet`. `SAVE_VERSION` stays 1; the zod `trainerSchema` is optional in `saveSchema`, as strict as `sheetSchema` (enums from `RANKS`, `AGE_GROUPS`, `TRAINER_ATTRIBUTES`, `SOCIAL_ATTRIBUTES`, `TRAINER_SKILLS`, `POTION_IDS`; `ItemRef` uses the existing `heldItemSchema`).
  - `SaveApi.createTrainer(): void`: adds `createTrainer()` when there's no trainer; does nothing when there is one.
  - `SaveApi.updateTrainer(change: (t: TrainerSheet) => TrainerSheet): void`: does nothing when there's no trainer.

- [ ] **Step 1: Write the failing tests:**
  - `types.test.ts`: `a save with a trainer validates`, using `createTrainer()`; `a trainer with an unknown skill fails validation`.
  - `SaveProvider.test.tsx`: `a save without a trainer loads and stays without one`: seed a save with one Pokémon and no trainer, render, change nothing; the loaded data has no `trainer`, and the store's save count is unchanged (use the same write-count technique as `an invalid save is reported and never overwritten`). `createTrainer then updateTrainer persists`: create, then `updateTrainer(t => ({ ...t, name: 'Ash' }))`; inside `waitFor`, `readSave()` has `trainer.name` 'Ash'. `createTrainer twice keeps the first trainer`.
- [ ] **Step 2: Run** `npx vitest run src/save`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run src/save`, then `npm test`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(save): keep one trainer in the save`.

### Task 4: Shared sheet pieces

Pure refactor of `src/sheet/`, so the trainer sheet can reuse its parts. The Pokémon sheet looks and behaves the same.

**Files:**
- Create: `src/sheet/BudgetBlock.tsx`, `src/sheet/AddRow.tsx`, `src/sheet/SkillRoll.tsx`, `src/sheet/itemText.ts`
- Modify: `src/sheet/BuildSection.tsx`, `src/sheet/CardSection.tsx`

**Interfaces:**
- Produces:
  - `BudgetBlock({ title: string; budget: Budget; children: ReactNode })`: moved from `BuildSection.tsx` as is.
  - `AddRow({ label: string; placeholder: string; button: string; onAdd(text: string): void })`: the generalized `AddSkill` form (trims, ignores blank, clears after adding). `BuildSection` uses it as `label="New skill name" placeholder="Skill name" button="Add skill"`.
  - `SkillRoll({ who: string; skill: string; value: number; extraDice: number; initial: string; groups: { label: string; scores: Record<string, number> }[] })`: the existing roll control generalized. The select shows one `<optgroup>` per group. The pool is the chosen attribute's score + `value` + `extraDice`. The label is `` `${who} · ${attribute} + ${skill}` ``. The aria-labels stay `Attribute for {skill}` and `Roll {skill}`.
  - `itemRefFromText(text: string, items: ItemRecord[]): ItemRef | null` and `itemRefText(ref: ItemRef | null, items: ItemRecord[]): string`: `heldItemFromText` and `heldItemText` moved out of `CardSection.tsx` and renamed.

- [ ] **Step 1:** No new tests: the existing `src/sheet` tests pin this behaviour (budget headings, skill-roll pool, held item matching).
- [ ] **Step 2: Implement** the moves. `BuildSection` passes `groups=[{ label: 'Attributes', scores: derived.attributes }, { label: 'Social attributes', scores: derived.social }]`.
- [ ] **Step 3: Run** `npx vitest run src/sheet`, then `npm test` and `npm run lint`. Expected: all green with no test edited.
- [ ] **Step 4: Commit:** `refactor(sheet): share budget heading, add row, skill roll and item text`.

### Task 5: Trainer card on the Box, and the sheet's card and vitals

**Files:**
- Create:
  - `src/trainer/TrainerCard.tsx`: the compact Box card, or "No trainer yet" with Create trainer.
  - `src/trainer/TrainerSheetScreen.tsx`: the page, its sections in `Panel`s, one column on phones and two otherwise (same CSS approach as `src/sheet/sheet.module.css`).
  - `src/trainer/useTrainer.ts`
  - `src/trainer/CardSection.tsx`: names, rank, age, money, League / Trainer's Licence.
  - `src/trainer/VitalsSection.tsx`
  - `src/trainer/trainer.module.css`
  - `src/trainer/Trainer.test.tsx`
- Modify: `src/screens/BoxScreen.tsx` (the card above `BoxList`, inside the same `DataBoundary`), `src/routes.tsx` (`box/trainer` → `TrainerSheetScreen`), `src/dex/links.ts` (`export const trainerHref = '/box/trainer'`).

**Interfaces:**
- Consumes: `useSave()` (`data.trainer`, `createTrainer`, `updateTrainer`, `data.options`), `deriveTrainer`, `stepTrainerTrack`, `setMoney` (Task 2), `Stepper`.
- Produces: `useTrainer(): { trainer: TrainerSheet; derived: TrainerDerived; update(change: (t: TrainerSheet) => TrainerSheet): void } | null` (null when there's no trainer), and `trainerName(t: TrainerSheet): string` (`t.name` or `'Trainer'`).
- **Copy and behaviour:**
  - **Box card with a trainer:** picture (if any), name, "{rank} · {age}", "HP c/m", "Will c/m", "₽ 2,000" (`toLocaleString('en-US')`), and a link "Open trainer sheet" to `#/box/trainer`. Task 8 adds the team row.
  - **No trainer:** "No trainer yet" and a **Create trainer** button that calls `createTrainer()` and navigates to `#/box/trainer`. `#/box/trainer` with no trainer shows the same card.
  - **Sheet card:** inputs labelled "Character name", "Player name", "League / Trainer's Licence"; selects "Rank" (`RANKS`) and "Age" (`AGE_GROUPS`); "Money" number input that stores through `setMoney` (keep a draft while typing, like Training Points in `src/sheet/BondSection.tsx`).
  - **Vitals:** Steppers "HP" (`c/m`, changing `damage`) and "Will" (changing `willSpent`), and "Lethal damage" only when `options.lethalDamage` is on, all through `stepTrainerTrack`.

- [ ] **Step 1: Write the failing tests** (`useFixtureData()`):
  - `the Box shows No trainer yet and Create trainer opens the sheet`: `renderApp('#/box')`, find "No trainer yet", click "Create trainer"; the "Character name" input shows, and inside `waitFor` `readSave()` has a trainer with rank 'Rookie'.
  - `the Box card shows the trainer`: seed `trainer: { ...createTrainer(), name: 'Ash' }`; the Box shows "Ash", "Rookie · Teen", "HP 5/5", "Will 4/4", "₽ 2,000".
  - `the sheet shows HP and Will, and damage lowers HP`: "Lower HP" once → "HP 4/5" (`damage` 1).
  - `lethal damage shows only when the option is on`.
  - `typing a negative money amount stores 0`.
  - `edits persist`: type a character name, then `readSave()` has it.
- [ ] **Step 2: Run** `npx vitest run src/trainer`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run src/trainer`, then `npm test` and `npm run lint`. Expected: PASS and clean.
- [ ] **Step 5: Commit:** `feat(trainer): trainer card on the Box, sheet card and vitals`.

### Task 6: Build: attributes, social attributes and skills

**Files:**
- Create: `src/trainer/BuildSection.tsx`, `src/trainer/TrainerBuild.test.tsx`
- Modify: `src/trainer/TrainerSheetScreen.tsx`

**Interfaces:**
- Consumes: `changeTrainerAttribute`, `changeTrainerSocial`, `changeTrainerSkill`, `changeTrainerExtraSkill` (Task 2); `BudgetBlock`, `AddRow`, `SkillRoll` (Task 4); `Stepper`.
- **Copy and behaviour:**
  - Budget blocks "Attributes" (steppers showing "value / cap"), "Social attributes" and "Skills", the last grouped under Fight, Survival, Social, Knowledge and Extra headings.
  - Each skill (and extra skill) has a `SkillRoll` with `who={trainerName(t)}`, `extraDice={derived.extraSkillDice}`, groups Attributes (`derived.attributes`) and Social attributes (`derived.social`). Defaults: Fight → Strength, Survival → Dexterity, Social → Insight, Knowledge → Insight, Extra → Strength.
  - Extra skills: `AddRow` ("Add skill"), steppers, and a Remove button per extra skill.

- [ ] **Step 1: Write the failing tests** (seed `trainer: createTrainer()`):
  - `spending past the budget shows the message`: "Raise Strength" four times works and shows "Strength 5 / 5" (the Rookie Teen budget of 4 is spent); then "Raise Dexterity" shows "You don't have enough points to spend." and Dexterity stays 1.
  - `lowering the age shows over by N`: seed an Adult with Strength points 4 and Dexterity points 4; select Age "Child"; the Attributes heading shows "over by 6"; "Raise Insight" shows the no-points message; "Lower Strength" works.
  - `the skills list the Knowledge group`: "Crafts", "Lore", "Medicine", "Science" are shown.
  - `a skill roll opens the dice drawer with the pool`: "Raise Lore" once, then "Roll Lore" with Insight; the drawer is open and "Number of dice" is 2.
  - `an extra skill can be added and removed`.
- [ ] **Step 2: Run** `npx vitest run src/trainer/TrainerBuild.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run src/trainer`, `npm test` and `npm run lint`. Expected: PASS and clean.
- [ ] **Step 5: Commit:** `feat(trainer): attributes, social attributes and skills with rolls`.

### Task 7: Character, backpack, badges and Key Stone

**Files:**
- Create: `src/trainer/CharacterSection.tsx`, `src/trainer/BackpackSection.tsx`, `src/trainer/BadgesSection.tsx`, `src/trainer/TrainerGear.test.tsx`
- Create fixtures: `scripts/data/__fixtures__/v3.0/Items/Potion.json`, `Super Potion.json`, `Hyper Potion.json`, copied unchanged from `Pokerole-Data/v3.0/Items/`.
- Modify: `scripts/data/schemas.ts` (`itemSchema` gains `HealthRestored: z.number().optional()`), `scripts/data/load.test.ts` (fixture item count 1 → 4), `src/trainer/TrainerSheetScreen.tsx`

**Interfaces:**
- Consumes: `loadNatures`, `loadItems` (`src/data/client.ts`, read with `use()`); `stepPocketQuantity`, `stepPotionCount`, `openPotion`, `stepOpenPotion`, `stepKeyStone`, `rechargeKeyStone` (Task 2); `AddRow`, `itemRefFromText`, `itemRefText` (Task 4).
- **Copy and behaviour:**
  - **Character:** "Nature" select (dataset natures, plus "No nature"), showing the nature's `Keywords` only, never its Confidence (Colton, 2026-12-12). "Concept" text input. "Achievements": `AddRow` ("Add achievement"), each with a "Done" checkbox labelled by its text, and Remove.
  - **Backpack:** "Big Pocket" and "Small Pocket", each with an add row whose input has a datalist of **every** dataset item name; added text goes through `itemRefFromText`, quantity 1. Each entry shows its name, a quantity Stepper (label = the entry's name) and Remove. "Potions Pocket": for each of `POTION_IDS`, the item's dataset `Name`, a count Stepper and an "Open one" button (disabled at count 0). Below: "Open: {Name}" with a Stepper "Units left" showing `n / {HealthRestored}`, or "No potion open". Units come from the dataset record's `HealthRestored`.
  - **Badges and Key Stone:** "Gym Badge Case": `AddRow` ("Add badge") and Remove. "Has a Key Stone" checkbox. When ticked: Stepper "Mega charges" showing `n / KEY_STONE_CHARGES`, and a "Recharge" button.

- [ ] **Step 1: Write the failing tests** (seed `trainer: createTrainer()`):
  - `the nature shows its keywords without its Confidence`: select "Adamant"; "Powerful, Fierce, Relentless" shows and no text matches `/Confidence/`.
  - `a dataset item in a pocket is stored as an item`: add "Potion" to Big Pocket; `readSave()` has `bigPocket[0]` `{ item: { kind: 'item', itemId: 'potion' }, quantity: 1 }`. Adding "Lucky rock" stores `{ kind: 'text', text: 'Lucky rock' }`.
  - `opening a potion fills the open bottle`: seed potions `{ potion: 0, 'super-potion': 1, 'hyper-potion': 0 }`; "Open one" for Super Potion; "Open: Super Potion" and "Units left 4 / 4" show, and the Super Potion count is 0. "Lower Units left" → "3 / 4".
  - `Open one is disabled with none left`.
  - `the Key Stone recharges to 10`: tick "Has a Key Stone", "Lower Mega charges" twice → "8 / 10", "Recharge" → "10 / 10".
  - `achievements can be ticked done`.
- [ ] **Step 2: Run** `npx vitest run src/trainer/TrainerGear.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` (the data build tests see the new fixtures) and `npm run lint`. Expected: PASS and clean.
- [ ] **Step 5: Commit:** `feat(trainer): character, backpack, potions, badges and Key Stone`.

### Task 8: The team

**Files:**
- Create: `src/trainer/TeamList.tsx`, `src/trainer/TrainerTeam.test.tsx`
- Modify: `src/trainer/TrainerCard.tsx` (compact team row), `src/trainer/TrainerSheetScreen.tsx` (Team section)

**Interfaces:**
- Consumes: `useSave().data.pokemon`, `loadPokemonIndex`, `loadPokemon`, `loadItems`, `deriveSheet`, `Sprite`, `sheetHref`, `displayName` (`src/sheet/useSheet.ts`), `itemRefText` (Task 4).
- Produces: `TeamList({ compact?: boolean })`. It reads the party live from the save (`slot.area === 'party'`, sorted by `slot.index`).
  - **Full:** each member is a link to its sheet with sprite, name, rank, held item name (or nothing), and "HP c/m".
  - **Compact (Box card):** sprites only, each a link with the Pokémon's name as its accessible name.
  - Empty party: "No Pokémon in the party yet." A member whose species isn't in the index shows its saved name and "HP ?", as `BoxList` does.

- [ ] **Step 1: Write the failing tests** (seed a trainer, and Snover in party slot 0 plus Abomasnow in box 0):
  - `the team lists only the party`: the Team section shows Snover's name and "HP 5/5", and not Abomasnow.
  - `the team updates when a party Pokémon changes`: open Snover's sheet, "Lower HP" once, go back to `#/box/trainer`; the team shows "HP 4/5".
  - `a party member missing from the dataset is listed by name`: seed `speciesId: 'missingmon'`, `speciesName: 'Missingmon'` in the party; the team shows "Missingmon" and "HP ?".
  - `an empty party says so`.
- [ ] **Step 2: Run** `npx vitest run src/trainer/TrainerTeam.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run src/trainer`, `npm test` and `npm run lint`. Expected: PASS and clean.
- [ ] **Step 5: Commit:** `feat(trainer): live team from the party`.

### Task 9: The picture

**Files:**
- Create: `src/trainer/picture.ts`, `src/trainer/picture.test.ts`, `src/trainer/limits.ts`, `src/trainer/TrainerPicture.test.tsx`
- Modify: `src/trainer/CardSection.tsx`, `src/trainer/TrainerCard.tsx`

**Interfaces:**
- Produces:
  - `src/trainer/limits.ts`: `PICTURE_MAX_SIDE = 256` and `PICTURE_QUALITY = 0.85`, commented as UI choices, not rules.
  - `fitWithin(width: number, height: number, maxSide: number): { width: number; height: number }`: scales down to fit, keeps the aspect ratio, rounds, and never scales up.
  - `shrinkPicture(file: File): Promise<string>`: decodes with `createImageBitmap`, draws at `fitWithin(…, PICTURE_MAX_SIDE)` on a canvas, and returns `canvas.toDataURL('image/jpeg', PICTURE_QUALITY)`. It rejects when the file can't be decoded.
- **Copy and behaviour:** a file input labelled "Picture" (`accept="image/*"`) and a "Remove picture" button (shown when there's a picture). The picture shows as an `<img alt="{trainerName}">` on the sheet card and the Box card. A rejected `shrinkPicture` shows "That picture couldn't be read." and changes nothing.
- jsdom has no `createImageBitmap` or canvas, so the app tests mock `./picture`'s `shrinkPicture` with `vi.mock`.

- [ ] **Step 1: Write the failing tests:**
  - `picture.test.ts`: `fitWithin scales the longer side down to the max` (`fitWithin(1024, 512, 256)` → `{ width: 256, height: 128 }`; `fitWithin(300, 900, 256)` → `{ width: 85, height: 256 }`); `fitWithin never scales up` (`fitWithin(100, 50, 256)` → `{ width: 100, height: 50 }`).
  - `TrainerPicture.test.tsx` (`shrinkPicture` mocked to resolve `'data:image/jpeg;base64,AAA'`): `uploading a picture stores the shrunk image` (upload a `File` with `userEvent.upload`; `readSave()` has `trainer.picture` equal to the mocked URL, and the img shows). `an unreadable picture shows a message and keeps the old one` (seed a picture, mock a rejection; the message shows and `trainer.picture` is unchanged). `Remove picture clears it`.
- [ ] **Step 2: Run** `npx vitest run src/trainer/picture.test.ts src/trainer/TrainerPicture.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run src/trainer`, `npm test` and `npm run lint`. Expected: PASS and clean.
- [ ] **Step 5: Commit:** `feat(trainer): trainer picture, shrunk before saving`.

### Task 10: Docs and a browser check

**Files:**
- Modify: `CLAUDE.md` (a `src/trainer/` entry: one trainer per save, optional in the save; `createTrainer` / `updateTrainer`; the team reads the party live; the shared sheet pieces in `src/sheet/` and `src/game/budget.ts`; picture limits are UI choices; `shrinkPicture` is mocked in tests).
- Modify: `docs/superpowers/specs/2026-12-11-phase-3-sheet-fields.md` §7, to say 3b is split into 3b-1 (trainer sheet) and 3b-2 (battle forms and Battle Bond).

- [ ] **Step 1:** Run `npm run build`. Expected: no errors.
- [ ] **Step 2:** Run `npx vite preview --port 4173 --strictPort` in the background. Take headless Edge screenshots of `#/box` (no trainer, then with a trainer and a party) and `#/box/trainer` at 1280×900 and 390×844. Check that the card reads well above the Box list, the sheet reads well inside the glass on both sizes, and the picture shows. Stop the preview server by its pid.
- [ ] **Step 3:** Update the docs.
- [ ] **Step 4:** Run `npm test` and `npm run lint`. Expected: green.
- [ ] **Step 5: Commit:** `docs: phase 3b-1 notes`.
