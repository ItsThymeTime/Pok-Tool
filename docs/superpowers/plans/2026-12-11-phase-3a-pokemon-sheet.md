# Phase 3a: Pokémon Sheet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Players can add a Pokémon from the Pokédex to their Box, then keep its complete corebook sheet in the tool: build, battle numbers, moves with one-tap rolls, a combat action counter, Evolve and Change Form. Everything is saved on the device.

**Architecture:**
- **Rules:** every rule value lives in `src/rules/`.
- **Logic:** pure functions in `src/game/` (sheet maths, budgets, move rolls, combat counter, evolution and form options), tested without React.
- **Storage:** a small storage layer in `src/save/` keeps one save document in IndexedDB, with an in-memory fallback for tests. A `SaveProvider` in the device shell (next to `DiceProvider`) exposes it through `useSave()`.
- **Screens:** under `src/sheet/` (the sheet), `src/screens/BoxScreen.tsx` (a simple list), `src/options/` (the Options page), and an "Add to Box" control on the Dex entry.

**Tech Stack:** React 19, react-router 8 (hash router), TypeScript ~6, CSS modules, Vitest + Testing Library + jsdom, zod v4. New dev dependency: `fake-indexeddb`, used only to test the IndexedDB adapter.

**Spec:**
- `docs/superpowers/specs/2026-12-11-phase-3-sheet-fields.md`: the field list Colton approved. It is the authority for this plan.
- `docs/superpowers/specs/2026-12-10-poketool-roadmap-design.md`: the roadmap. See Phase 3, and decisions 9–10 in §8.

## Global Constraints

- **No magic numbers.** Every rule value is a named export in `src/rules/`, with a corebook page comment (or "Decided by Colton, 2026-12-11"), and is imported wherever it's used. ESLint forbids number literals other than 0 and 1 in `src/game/**`.
- **Rules questions** that the dataset, the spec or the field list don't answer go to Colton. **Form and evolution questions always go to Colton. Never infer them.**
- Dataset records are keyed by `_id`. Never edit `Pokerole-Data/`.
- Use Book sprites everywhere (`spriteUrl`).
- **Committing:**
  - Stage exact paths only; never `git add -A` or `git add .`.
  - Never stage `README.md` or the corebook PDF.
  - End every commit message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **The screen:**
  - Only `<main>` scrolls.
  - Never put a `mask-image` or `filter` on the scroller.
  - Phone layout uses `@container (max-width: 600px)`.
- **App tests:**
  - `renderApp(hash)` is async.
  - User events run outside `act` (see `src/test/setup.ts`).
  - Use `useFixtureData()` for data.
  - Mock dice with `vi.spyOn(Math, 'random')`.
- Work on branch `phase-3a-pokemon-sheet`. Before Task 1, commit the two spec docs and this plan there.

## Builder's calls in this plan (Colton can overrule)

1. **Storage:** the save is one JSON document in IndexedDB (database `poketool`, store `save`, key `current`).
2. **HP and Will are stored as damage taken and Will spent.** Current HP and Will are always max minus what was taken, so a change to max (evolving, raising Vitality) never leaves them out of range.
3. **A new Pokémon** starts at its species' suggested rank (changeable in the Add form), with its first ability, no nature, no item, no moves, no points spent, and Happiness and Loyalty at the starter values (2 and 2, p.45).
4. **Extra (custom) skills use the same skill-point budget and limit** as the listed skills.
5. **Lowering a Pokémon's rank never deletes points.** The sheet shows "over by N" and + is disabled until the player removes points.
6. **Moves whose pool can't be worked out** (accuracy `SameAsBaseMove`, `Varies`, `Will`, `Missing…`, trainer-only skills, or Power `X`) still use an action and grey out when tapped. Instead of rolling a guessed pool, they open the dice drawer for a hand roll, with the successes needed already set.
7. **Move rolls show on the sheet** (last roll panel) and are recorded in the dice history. Skill, Evasion and Clash rolls open the dice drawer set up for the pool, as Phase 2 planned.
8. **A miss rolls no damage.** Damage dealt is shown before type effects, since the sheet doesn't know the foe's types.
9. **Battle Bond level** is the Pokémon's own level in 3a. The party cap comes in 3b.
10. **All on/off switch forms** (Mega, Primal, Crown, Battle Bond Greninja, Ultra Burst) come in 3b, together with the Key Stone. The "Pokémon ranked past its trainer" warning also waits for 3b, because there's no trainer yet.
11. **Release:** a sheet has a "Release" button, with a confirm step, that removes the Pokémon.
12. **An unreadable save** (fails validation) shows an error and is never overwritten.
13. **Add to Box is hidden on switch-only forms** (Megas, Primals, Crowned, Battle Bond Greninja, Ultra Burst). Confirmed by Colton, 2026-12-11.

## Review Focus

1. **Lowering the rank after spending points:**
   - Each budget shows "over by N".
   - + is refused with the no-points message, and − still works.
   - Nothing throws, and no stored value is changed.
   - Pinned in Task 3: `over-budget after a rank drop keeps points and blocks +`.
2. **Evolving into a species with a lower attribute max, or lower HP:**
   - Attribute points are clamped, and the removed points return to "points left".
   - Current HP shows 0 or more, never negative.
   - Pinned in Tasks 3 and 5: `current HP never goes below 0 when max HP drops`, and `changeSpecies clamps points to the new max`.
3. **A saved Pokémon whose species `_id` is missing from the dataset** (renamed upstream):
   - The Box still lists it, using its saved name.
   - Its sheet shows a "species missing" message instead of crashing.
   - Pinned in Task 9: `a sheet whose species left the dataset shows a message`.
4. **A save that fails validation** (corrupt, or a future version):
   - The provider shows an error, and nothing is written back.
   - Pinned in Task 6: `an invalid save is reported and never overwritten`.
5. **Rapid repeated taps on a used move, or a 6th action:**
   - Nothing rolls, and the counter stays at 5.
   - Pinned in Task 4 (`useAction refuses a used key and a 6th action`) and in Task 10 (`a used move button is disabled`).

---

### Task 1: Rule values for sheets, combat, bond, evolution and forms

**Files:**
- Modify: `src/rules/characters.ts`, `src/rules/index.ts`
- Create: `src/rules/battle.ts`, `src/rules/bond.ts`, `src/rules/evolution.ts`, `src/rules/forms.ts`, `src/rules/options.ts`, `src/rules/box.ts`, `src/rules/typeChart.ts`
- Test: `src/rules/rules.test.ts` (extend), `src/rules/forms.test.ts` (new; reads the real dataset with `node:fs`)

**Interfaces:**
- Produces, in `src/rules/characters.ts`:
  - `POKEMON_ATTRIBUTES = ['Strength','Dexterity','Vitality','Special','Insight'] as const` and `type PokemonAttribute`.
  - `SOCIAL_ATTRIBUTES = ['Tough','Cool','Beauty','Cute','Clever'] as const` and `type SocialAttribute`.
  - `POKEMON_SKILL_GROUPS = { Fight: ['Brawl','Channel','Clash','Evasion'], Survival: ['Alert','Athletic','Nature','Stealth'], Social: ['Charm','Etiquette','Intimidate','Perform'] } as const`, `POKEMON_SKILLS` (the 12, flattened), and `type PokemonSkill`.
  - `SKILL_START = 0`.
- Produces, in `src/rules/battle.ts` (p.56–65, 88–89):
  - `MAX_ACTIONS_PER_ROUND = 5` (p.57)
  - `INITIATIVE_DICE = 1` (p.56)
  - `STAB_DICE = 1` (p.64)
  - `MIN_DAMAGE_POOL = 1` (p.64)
  - `MIN_DAMAGE = 1` (p.65)
  - `CRITICAL_MARGIN = 3` (p.65)
  - `HIGH_CRITICAL_MARGIN = 2` (p.65)
  - `CRITICAL_BONUS_DICE = 2` (p.65)
  - `HIGH_CRITICAL_TAG = 'High Critical'`: the move-effect text that marks High-Critical moves.
  - `TYPE_EFFECT_DAMAGE = { extremely: 2, super: 1, notVery: -1, mostlyIneffective: -2 }` (p.52)
  - `STATUS_CONDITIONS = ['1st Degree Burn','2nd Degree Burn','3rd Degree Burn','Poison','Badly Poisoned','Paralysis','Frozen Solid','Sleep','Confusion','Disable','Flinch','In Love'] as const` and `type StatusCondition` (p.88–89).
- Produces, in `src/rules/bond.ts`:
  - `BOND_TRAIT_MIN = 0` and `BOND_TRAIT_MAX = 5`: the range for Happiness and Loyalty (p.28).
  - `BATTLE_BOND_LEVELS: { level: number; happiness: number; loyalty: number }[] = [{1,3,3},{2,4,3},{3,4,4},{4,5,4},{5,5,5}]` (p.615; minimums from Colton, 2026-12-11).
  - `BATTLE_BOND_TRANSFORM_LEVEL = 5`.
- Produces, in `src/rules/evolution.ts`:
  - `EVOLUTION_COST_BY_SPEED = { Fast: 10, Medium: 30, Slow: 50 } as const` (p.112).
  - `OTHER_EVOLUTION_COST = 0` (Colton).
  - `EVOLUTION_KINDS = ['Level','Stone','Trade','Stat','Item','Special'] as const`.
  - `type EvolutionSpeed = keyof typeof EVOLUTION_COST_BY_SPEED`.
- Produces, in `src/rules/forms.ts`: `CHANGE_FORM_GROUPS: readonly (readonly string[])[]`, `SWITCH_FORM_IDS: readonly string[]` and `STANDALONE_FORM_IDS: readonly string[]`, with exactly these `_id`s (field list §3):
  - **Change Form groups** (one array each):
    - `rotom` with `rotom-heat-form`, `-wash-form`, `-frost-form`, `-fan-form`, `-mow-form`, `-dex-form`
    - `deoxys` with `-attack-form`, `-defense-form`, `-speed-form`
    - the four `ogerpon-*-mask-form`s
    - `tornadus` / `tornadus-therian-form`, `thundurus` / `thundurus-therian-form`, `landorus` / `landorus-therian-form`, `enamorus` / `enamorus-therian-form`
    - `giratina` / `giratina-origin-form`
    - `shaymin` / `shaymin-sky-form`
    - `hoopa` / `hoopa-unbound-form`
    - `keldeo` / `keldeo-resolute-form`
    - `kyurem` / `kyurem-black-form` / `kyurem-white-form`
    - `necrozma` / `necrozma-dusk-mane-form` / `necrozma-dawn-wings-form`
    - `zygarde-cell` / `zygarde-10` / `zygarde-50` / `zygarde-100`
    - `aegislash` / `aegislash-blade-form`
    - `darmanitan` / `darmanitan-zen-form`
    - `darmanitan-galarian-form` / `darmanitan-galarian-zen-form`
    - `minior` / `minior-core`
    - `wishiwashi` / `wishiwashi-swarm-form`
    - `eiscue` / `eiscue-no-ice-form`
    - `palafin-zero-form` / `palafin-hero-form`
    - `meloetta` / `meloetta-pirouette-form`
    - `terapagos-normal-form` / `terapagos-terastal-form` / `terapagos-stellar-form`
    - `eternatus` / `eternatus-eternamax-form`
  - **Switch forms** (3b): `groudon-primal-form`, `kyogre-primal-form`, `greninja-battle-bond-form`, `zacian-crown-form`, `zamazenta-crown-form`, `necrozma-ultra-burst-form`. Megas are found from evolution kind `Mega`, so they aren't listed.
  - **Standalone:** the four `oricorio-*-form`s, `dialga-origin-form`, `palkia-origin-form`, `calyrex-ice-rider-form`, `calyrex-shadow-rider-form`.
- Produces, in `src/rules/options.ts`:
  - `DEFENSE_OPTIONS = ['vitality-both', 'vitality-insight'] as const` and `type DefenseOption` (p.27).
  - `DEFAULT_OPTIONS = { defense: 'vitality-both', lethalDamage: false }`.
- Produces, in `src/rules/box.ts`: `PARTY_SIZE = 6`, `BOX_COUNT = 3`, `BOX_SLOTS = 30` (Colton, 2026-12-11).
- Produces, in `src/rules/typeChart.ts`:
  - `TYPE_CHART: Record<PokemonType, { superEffective: PokemonType[]; notVeryEffective: PokemonType[]; noEffect: PokemonType[] }>`, keyed by **attacking** type. It's the main games' current chart (Colton: "the exact same as in the normal Pokémon games").
  - `PokemonType` comes from `src/theme/typeColors.ts`.

- [ ] **Step 1: Write the failing tests** in `rules.test.ts`:
  - `battle bond minimums are Colton's table`: `BATTLE_BOND_LEVELS` maps to `[[1,3,3],[2,4,3],[3,4,4],[4,5,4],[5,5,5]]`.
  - `evolution costs`: `EVOLUTION_COST_BY_SPEED` toEqual `{Fast:10, Medium:30, Slow:50}`, and `OTHER_EVOLUTION_COST` is 0.
  - `combat values`: `MAX_ACTIONS_PER_ROUND` is 5, `CRITICAL_MARGIN` 3, `HIGH_CRITICAL_MARGIN` 2, `CRITICAL_BONUS_DICE` 2.
  - `box size`: `PARTY_SIZE` 6, `BOX_COUNT` 3, `BOX_SLOTS` 30.
  - `type chart spot checks`:
    - `TYPE_CHART.Electric.noEffect` toEqual `['Ground']`
    - `TYPE_CHART.Fighting.superEffective` contains Normal, Ice, Rock, Dark and Steel
    - `TYPE_CHART.Dragon.noEffect` toEqual `['Fairy']`
    - `TYPE_CHART.Fire.notVeryEffective` contains Fire, Water, Rock and Dragon
    - every attacking type is a key, and each list only holds `POKEMON_TYPES` values.

  In `forms.test.ts`:
  - `every form id exists in the dataset`: read `Pokerole-Data/v3.0/Pokedex/*.json`, and expect every id in the three lists to be among the `_id`s.
  - `no id is in two lists, or in two groups`.
- [ ] **Step 2: Run** `npx vitest run src/rules`. Expected: FAIL (the modules don't exist).
- [ ] **Step 3: Implement** the files above. Re-export the new modules from `src/rules/index.ts`.
- [ ] **Step 4: Run** `npx vitest run src/rules`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(rules): sheet, combat, bond, evolution and form values`.

### Task 2: Type matchups and Battle Bond level

**Files:**
- Create: `src/game/typeChart.ts`, `src/game/bond.ts`
- Test: `src/game/typeChart.test.ts`, `src/game/bond.test.ts`

**Interfaces:**
- Consumes: `TYPE_CHART`, `BATTLE_BOND_LEVELS` (Task 1).
- Produces:
  - `type Matchup = 'extremely' | 'super' | 'notVery' | 'mostlyIneffective' | 'immune'`.
  - `defensiveProfile(types: string[]): Record<Matchup, PokemonType[]>`. For each attacking type, count weaknesses minus resistances across the defender's types. Immune wins over everything. A count of +2 is extremely, +1 super, −1 notVery, −2 mostlyIneffective, and 0 is left out. Unknown type strings (`''`) are ignored.
  - `battleBondLevel(happiness: number, loyalty: number): number`: the highest level whose minimums are both met, or 0.

- [ ] **Step 1: Write the failing tests:**
  - `Rock/Ground takes extremely effective from Water and Grass`.
  - `Steel/Water takes mostly ineffective from Ice`. (Book example p.52: "Ice-Type Move used against a Steel/Water Pokémon".)
  - `Ghost is immune to Normal and Fighting`.
  - `Grass/Ice (Snover) is extremely weak to Fire`.
  - `a weakness and a resistance cancel out`: Water/Ground vs Grass is extremely, and Water/Ground vs Fire is neutral (absent from every list).
  - `battleBondLevel(2,2)` is 0; `(3,3)` 1; `(4,3)` 2; `(5,4)` 4; `(5,5)` 5; `(5,3)` 2. Happiness 5 with Loyalty 3 meets levels 1 and 2 only.
- [ ] **Step 2: Run** `npx vitest run src/game/typeChart.test.ts src/game/bond.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** both functions.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(game): defensive type matchups and battle bond level`.

### Task 3: The Pokémon sheet model, derived values and point budgets

**Files:**
- Create: `src/game/pokemonSheet.ts`
- Test: `src/game/pokemonSheet.test.ts`

**Interfaces:**
- Consumes:
  - From Task 1: the rules lists, `DefenseOption`, `StatusCondition`, `PARTY_SIZE`.
  - Existing rules: `RANK_TABLE`, `HIGH_RANK_BONUS`, `CHAMPION_ATTRIBUTE_LIMIT_BONUS`, `maxHp`, `maxWill`, `maxMovesKnown`, `SOCIAL_ATTRIBUTE_START`, `SOCIAL_ATTRIBUTE_LIMIT`, `STARTER_HAPPINESS`, `STARTER_LOYALTY`.
  - `PokemonRecord` (`src/data/records.ts`), and `battleBondLevel` (Task 2).
- Produces:
  ```ts
  export type Slot = { area: 'party'; index: number } | { area: 'box'; box: number; index: number };
  export type HeldItem = { kind: 'item'; itemId: string } | { kind: 'text'; text: string };
  export interface MoveChoice { accuracy?: string; skill?: string; damage?: string }
  export interface KnownMove { moveId: string; choice?: MoveChoice }
  export interface CombatState { actionsUsed: number; used: string[]; battleBondUsed: boolean }
  export interface PokemonSheet {
    uid: string; speciesId: string; speciesName: string; nickname: string; ability: string; rank: Rank;
    natureId: string | null; heldItem: HeldItem | null; statuses: StatusCondition[];
    damage: number; lethalDamage: number; willSpent: number;
    attributePoints: Record<PokemonAttribute, number>; socialPoints: Record<SocialAttribute, number>;
    skills: Record<PokemonSkill, number>; extraSkills: { name: string; value: number }[];
    moves: KnownMove[]; happiness: number; loyalty: number; trainingPoints: number;
    accessories: string[]; notes: string;
    mysteryDungeon: { bagSlots: string[]; instinctAbility: string; logicAbility: string };
    combat: CombatState; slot: Slot;
  }
  export interface Budget { total: number; spent: number; left: number }
  export interface SheetDerived {
    attributes: Record<PokemonAttribute, number>; attributeCaps: Record<PokemonAttribute, number>;
    social: Record<SocialAttribute, number>;
    maxHp: number; currentHp: number; maxWill: number; currentWill: number;
    initiative: number; defense: number; specialDefense: number;
    evasionPool: number; clashPhysicalPool: number; clashSpecialPool: number;
    skillLimit: number; extraSkillDice: number; maxMoves: number; battleBond: number; fainted: boolean;
    budgets: { attributes: Budget; social: Budget; skills: Budget };
  }
  export type ChangeResult = { ok: true; sheet: PokemonSheet } | { ok: false; reason: 'no-points' | 'at-limit' | 'at-minimum' };
  export function speciesAbilities(species: PokemonRecord): string[];
  export function createSheet(species: PokemonRecord, rank: Rank, uid: string, slot: Slot): PokemonSheet;
  export function deriveSheet(sheet: PokemonSheet, species: PokemonRecord, defense: DefenseOption): SheetDerived;
  export function changeAttribute(sheet: PokemonSheet, species: PokemonRecord, attr: PokemonAttribute, delta: 1 | -1): ChangeResult;
  export function changeSocial(sheet: PokemonSheet, attr: SocialAttribute, delta: 1 | -1): ChangeResult;
  export function changeSkill(sheet: PokemonSheet, skill: PokemonSkill, delta: 1 | -1): ChangeResult;
  export function changeExtraSkill(sheet: PokemonSheet, index: number, delta: 1 | -1): ChangeResult;
  export function clampTrack(sheet: PokemonSheet, field: 'damage' | 'lethalDamage' | 'willSpent' | 'happiness' | 'loyalty' | 'trainingPoints', value: number, species: PokemonRecord, defense: DefenseOption): PokemonSheet;
  ```
- **Formulas** (field list §1):
  - Attribute = species base + points. Cap = species `Max*`, + `CHAMPION_ATTRIBUTE_LIMIT_BONUS` at Champion.
  - Social = `SOCIAL_ATTRIBUTE_START` + points, capped at `SOCIAL_ATTRIBUTE_LIMIT`.
  - Budgets: total = `RANK_TABLE[rank].attributePoints` / `.socialPoints` / `.skillPoints`. Skills spent = the 12 skills + extra skills.
  - Max HP = `maxHp(BaseHP, Vitality)`. Max Will = `maxWill(Insight)`. Both + `derivedStatBonus` at Master/Champion.
  - `currentHp = max(0, maxHp − damage)`, `currentWill = max(0, maxWill − willSpent)`, `fainted = currentHp === 0`.
  - Initiative = Dexterity + Alert, + bonus at high rank.
  - Defense = Vitality. Special Defense = Vitality for `'vitality-both'`, or Insight for `'vitality-insight'`. Both + bonus at high rank.
  - Evasion pool = Dexterity + Evasion. Clash pools = Strength + Clash, and Special + Clash.
  - `extraSkillDice` = `HIGH_RANK_BONUS.extraSkillDice` at Master/Champion, else 0. It's added by roll buttons, not to these pools.
  - `maxMoves = maxMovesKnown(Insight)`. `battleBond = battleBondLevel(happiness, loyalty)`.
- **Changes:**
  - +1 is refused with `'no-points'` when the budget has nothing left, and with `'at-limit'` at the cap (or at the rank's `skillLimit` for skills).
  - −1 is refused with `'at-minimum'` when no points were added there.
  - `clampTrack` clamps `damage` and `lethalDamage` to 0..maxHp, `willSpent` to 0..maxWill, Happiness and Loyalty to `BOND_TRAIT_MIN..MAX`, and Training Points to 0 or more.
- `speciesAbilities`: Ability1, Ability2, HiddenAbility, then EventAbilities split on `,`. All trimmed, empty ones dropped.
- `createSheet` follows builder's call 3. `speciesName` is the species `Name`, kept so the Box can still list a Pokémon whose species was removed from the dataset.

- [ ] **Step 1: Write the failing tests.** Fixture-like species objects are built in the test file; copy Snover's numbers: BaseHP 3, Str 2/4, Dex 1/3, Vit 2/4, Spe 2/4, Ins 2/4, Grass/Ice.
  - `createSheet starts from the species`: ability `'Snow Warning'`, Happiness 2, Loyalty 2, every point 0, `combat` toEqual `{actionsUsed:0, used:[], battleBondUsed:false}`.
  - `derived numbers for a Rookie Snover`: maxHp 5, maxWill 5, initiative 1, defense 2, specialDefense 2 (`'vitality-both'`) and 2 (`'vitality-insight'`), maxMoves 5, budgets.attributes toEqual `{total:2, spent:0, left:2}`.
  - `option 2 uses Insight for Sp.Def`: with Insight raised by 1, specialDefense is 3 under `'vitality-insight'`, and defense stays 2.
  - `Master adds 3 to HP, Will, initiative and defenses, and 2 skill dice`.
  - `Champion may go 2 over the attribute max`: the Strength cap is 6.
  - `+ is refused when no points are left`: on a Rookie, after two +Strength, a third returns `{ok:false, reason:'no-points'}`.
  - `+ is refused at the cap`: on a Champion with Dexterity at its cap, it returns `'at-limit'`.
  - `− is refused below the species base`: `'at-minimum'`.
  - `skills obey the rank limit`: at Rookie (limit 2), a third + on Brawl gives `'at-limit'`.
  - `extra skills share the skill budget`.
  - `over-budget after a rank drop keeps points and blocks +`: at Standard, spend 4 attribute points, then set the rank to Rookie. `budgets.attributes.left` is −2, + returns `'no-points'`, − returns ok, and the points are unchanged.
  - `current HP never goes below 0 when max HP drops`: damage 9 on max 5 gives currentHp 0 and fainted true.
  - `clampTrack keeps values in range`: Training Points −3 becomes 0, Happiness 7 becomes 5, damage 99 becomes maxHp.
  - `battle bond is derived`: Happiness 5 and Loyalty 5 give battleBond 5.
- [ ] **Step 2: Run** `npx vitest run src/game/pokemonSheet.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `src/game/pokemonSheet.ts`.
- [ ] **Step 4: Run** the same command. Expected: PASS. Then `npx eslint src/game`: no errors.
- [ ] **Step 5: Commit:** `feat(game): pokemon sheet model, derived values and point budgets`.

### Task 4: Combat counter and move rolls

**Files:**
- Create: `src/game/combat.ts`, `src/game/moveRoll.ts`
- Test: `src/game/combat.test.ts`, `src/game/moveRoll.test.ts`

**Interfaces:**
- Consumes:
  - From Task 3: `CombatState`, `PokemonSheet`, `SheetDerived`, `MoveChoice`.
  - From Task 1: the `battle.ts` values.
  - Existing: `rollDice` and `scorePool` from `src/game/dice.ts`, `MoveRecord`.
- Produces, in `combat.ts`:
  - `ActionKey`: a template-literal type, `'move:<moveId>'`, `'evasion'` or `'clash'`.
  - `requiredSuccesses(c: CombatState): number`: `actionsUsed + 1`.
  - `canUse(c: CombatState, key: ActionKey): boolean`: false when the key is in `used`, or when `actionsUsed >= MAX_ACTIONS_PER_ROUND`.
  - `useAction(c: CombatState, key: ActionKey): CombatState`: throws `Error` when `!canUse`.
  - `newRound(c: CombatState): CombatState`: clears `actionsUsed` and `used`.
  - `newBattle(c: CombatState): CombatState`: does what `newRound` does, and also clears `battleBondUsed`.
- Produces, in `moveRoll.ts`:
  ```ts
  export interface PoolSource { options: string[]; chosen: string | null; value: number | null } // value null: can't be worked out
  export interface MovePools {
    accuracy: number | null;            // attribute + skill (+ extra skill dice); null = hand roll
    accuracySources: { attribute: PoolSource; skill: PoolSource | null };
    damage: number | null;              // before foe defense and crits; null = no damage roll
    damageSource: PoolSource | null;
    stab: boolean; highCritical: boolean; isSupport: boolean;
  }
  export interface MoveRoll {
    required: number; accuracy: PoolRoll; hit: boolean; critical: boolean;
    damage: PoolRoll | null; damageDealt: number | null;
  }
  export function movePools(move: MoveRecord, stats: Record<string, number>, speciesTypes: string[], extraSkillDice: number, choice?: MoveChoice): MovePools;
  export function rollMove(pools: MovePools, required: number, foeDefense: number, random?: () => number): MoveRoll;
  export function sheetStats(sheet: PokemonSheet, derived: SheetDerived): Record<string, number>;
  ```
- **Rules:**
  - `sheetStats` maps every attribute, social attribute, Pokémon skill and extra skill name, plus `Happiness` and `Loyalty`, to its value.
  - `Accuracy1`, `Accuracy2` and `Damage1` are split on `/`. An option is known only if it's a key of `stats`. The default choice is the known option with the highest value, and `choice` overrides it. If any part has no known option, that pool is `null` (builder's call 6).
  - An empty `Accuracy2` means attribute only.
  - `Power` is a number, or `'Happiness + Loyalty'` (summed). Anything else makes damage `null`.
  - `Damage2: 'Happiness'` adds Happiness.
  - `isSupport` is true when `Category` is exactly `'Support'`. Support moves and empty `Damage1` give damage `null`.
  - STAB adds `STAB_DICE` when `move.Type` is one of `speciesTypes` and damage isn't null.
  - `highCritical` is true when `move.Effect` includes `HIGH_CRITICAL_TAG`.
  - `rollMove`:
    1. Rolls accuracy and scores it against `required`. A hit is an outcome of success.
    2. A critical is `successes >= required + (highCritical ? HIGH_CRITICAL_MARGIN : CRITICAL_MARGIN)`.
    3. On a hit with damage not null, rolls `max(MIN_DAMAGE_POOL, damage + (critical ? CRITICAL_BONUS_DICE : 0) − foeDefense)` dice.
    4. `damageDealt = max(MIN_DAMAGE, damage successes)`. On a miss, `damage` and `damageDealt` are null.
  - `rollMove` must not be called with `accuracy === null`; it throws.

- [ ] **Step 1: Write the failing tests.**
  - `combat.test.ts`:
    - `the nth action needs n successes`.
    - `useAction refuses a used key and a 6th action`: five different keys work, and a sixth throws; `move:tackle` twice throws.
    - `newRound clears actions but keeps the battle bond flag`.
    - `newBattle also clears the battle bond flag`.
  - `moveRoll.test.ts` (move objects inline; stats give Strength 3, Dexterity 2, Athletic 1, Channel 2, Special 4, Happiness 2, Loyalty 3):
    - `Tackle picks the higher of Dexterity/Strength`: accuracy 4 (Strength 3 + Athletic 1), damage 5 (Strength 3 + Power 2), with STAB for a Normal species.
    - `a choice overrides the default attribute`: choosing Dexterity gives accuracy 3.
    - `extra skill dice are added to accuracy only`: extraSkillDice 2 gives accuracy 6 and damage 5.
    - `support moves have no damage pool`.
    - `unknown sources give a hand roll`: `Accuracy1: 'SameAsBaseMove'` gives accuracy null, and `Power: 'X'` gives damage null.
    - `Happiness + Loyalty power`: damage is the attribute + 5.
    - `high critical is read from the effect text`.
    - `a critical adds two damage dice`: Math.random stubbed so all accuracy dice are 6s, with required 1 and accuracy pool 4. `critical` is true, and the damage roll has `damage + 2 − foeDefense` faces.
    - `high-critical needs only 2 over`: 3 successes against required 1 crits for a high-critical move and not for a normal one.
    - `a miss rolls no damage`.
    - `defense can't take the damage pool below 1 die`.
    - `no successes still deals 1 damage`.
- [ ] **Step 2: Run** `npx vitest run src/game/combat.test.ts src/game/moveRoll.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** both modules.
- [ ] **Step 4: Run** the same command. Expected: PASS. Then `npx eslint src/game`: no errors.
- [ ] **Step 5: Commit:** `feat(game): combat action counter and move rolls`.

### Task 5: Evolution and form options

**Files:**
- Create: `src/game/evolution.ts`
- Test: `src/game/evolution.test.ts`

**Interfaces:**
- Consumes:
  - From Task 1: `EVOLUTION_COST_BY_SPEED`, `OTHER_EVOLUTION_COST`, `EVOLUTION_KINDS`, and the forms lists.
  - From Task 3: `PokemonSheet`, `speciesAbilities`.
  - Existing: `EvolutionFamily` and `EvolutionEdge`.
- Produces:
  ```ts
  export type EvolutionCost = { kind: 'fixed'; points: number } | { kind: 'pick-speed' };
  export interface EvolutionOption { targetId: string; edge: EvolutionEdge; cost: EvolutionCost; requirement: string | null }
  export function evolutionOptions(speciesId: string, family: EvolutionFamily | undefined): EvolutionOption[];
  export function affordable(option: EvolutionOption, trainingPoints: number): boolean;
  export function speedCost(speed: EvolutionSpeed): number;
  export function requirementText(edge: EvolutionEdge): string | null;
  export function formOptions(speciesId: string): string[];
  export function changeSpecies(sheet: PokemonSheet, to: PokemonRecord, ability: string): PokemonSheet;
  export function evolve(sheet: PokemonSheet, to: PokemonRecord, ability: string, cost: number): PokemonSheet;
  ```
- **Rules:**
  - `evolutionOptions` keeps edges `from === speciesId` whose `kind` is in `EVOLUTION_KINDS` and whose target is in none of the three forms lists.
  - Cost: Level with a known speed (`Fast`/`Medium`/`Slow`) is a fixed cost from the table. Level with no speed or `Unknown` is `pick-speed`. Every other kind is fixed at `OTHER_EVOLUTION_COST`.
  - `affordable`: fixed means `points <= trainingPoints`; pick-speed means the cheapest speed is affordable.
  - `requirementText` joins the parts with `', '` after `'Needs '`, or returns null when there are none. The parts are:
    - `item`
    - `stat value` (e.g. `Loyalty 5`)
    - `special`
    - `'a trade'` for kind `Trade`
    - each `extra` value
  - `formOptions` returns the other members of the speciesId's Change Form group, in list order, or `[]`.
  - `changeSpecies`:
    - Sets `speciesId`, `speciesName` and `ability`.
    - Clamps each `attributePoints[a]` to `max(0, newCap − newBase)`. The cut points return to the budget automatically, since the budget is derived.
    - Keeps everything else.
  - `evolve` is `changeSpecies` minus `cost` Training Points. It throws when `cost > trainingPoints`.

- [ ] **Step 1: Write the failing tests.** Families are copied from the fixture build (`snover` → `abomasnow` Medium; Abomasnow → Mega). Charcadet's two Special edges, and a Kirlia-style `Special` edge with `item: 'Dawn Stone'`, are built inline.
  - `Snover evolves into Abomasnow for 30`.
  - `a Mega edge is not an evolution`: Abomasnow has no options.
  - `Charcadet has two free evolutions with their requirement`: costs 0, requirements `'Needs Wearing Auspicious Armor'` and `'Needs Wearing Malicious Armor'`.
  - `stat requirement text`: `{kind:'Stat', stat:'Loyalty', value:'5'}` gives `'Needs Loyalty 5'`.
  - `a level edge without speed asks for a speed`.
  - `form targets are never evolutions`: a `necrozma` family with Special edges to dusk-mane, dawn-wings and ultra-burst gives `[]`. A `calyrex` edge to `calyrex-ice-rider-form` gives `[]`.
  - `affordable`: 29 Training Points can't afford Medium, and 30 can.
  - `formOptions('rotom-heat-form')` contains `'rotom'` and `'rotom-wash-form'` but not itself. `formOptions('zygarde-50')` contains `'zygarde-cell'`. `formOptions('oricorio-baile-form')` is `[]`.
  - `changeSpecies clamps points to the new max`: 3 Strength points on a species with base 2 and max 4 become 2.
  - `evolve spends exactly the cost and refuses more than you have`.
- [ ] **Step 2: Run** `npx vitest run src/game/evolution.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `src/game/evolution.ts`.
- [ ] **Step 4: Run** the same command. Expected: PASS. Then `npx eslint src/game`: no errors.
- [ ] **Step 5: Commit:** `feat(game): evolution and change-form options`.

### Task 6: The save: schema, stores and provider

**Files:**
- Create:
  - `src/save/types.ts` (types plus a zod `saveSchema`)
  - `src/save/store.ts`
  - `src/save/SaveContext.ts`
  - `src/save/SaveProvider.tsx`
  - `src/save/slots.ts`
  - `src/test/save.ts`
- Modify:
  - `src/shell/DeviceShell.tsx`: wrap the shell in `SaveProvider`.
  - `src/test/setup.ts`: reset the memory store after each test.
  - `src/data/client.ts`: add `loadItems` and `loadNatures`, with record types `ItemRecord` and `NatureRecord` in `records.ts`, from `RawItem` and `RawNature`.
  - `package.json`: dev dependency `fake-indexeddb`.
- Test: `src/save/store.test.ts`, `src/save/slots.test.ts`, `src/save/SaveProvider.test.tsx`

**Interfaces:**
- Consumes: `PokemonSheet`, `createSheet`, `Slot` (Task 3); `DEFAULT_OPTIONS`, `DefenseOption`, and the box values (Task 1).
- Produces:
  ```ts
  // types.ts
  export interface Options { defense: DefenseOption; lethalDamage: boolean }
  export interface SaveData { version: 1; options: Options; pokemon: PokemonSheet[] }
  export const SAVE_VERSION = 1;
  export const saveSchema: z.ZodType<SaveData>;
  export function emptySave(): SaveData;
  // store.ts
  export interface SaveStore { load(): Promise<unknown>; save(data: SaveData): Promise<void> }  // load → undefined when nothing saved
  export function createMemoryStore(initial?: SaveData): SaveStore;
  export function createIndexedDbStore(dbName?: string): SaveStore;    // db 'poketool', store 'save', key 'current'
  export function defaultSaveStore(): SaveStore;    // IndexedDB when globalThis.indexedDB exists, else a module memory store
  export function resetDefaultSaveStore(): void;    // tests
  // slots.ts
  export function firstFreeSlot(pokemon: PokemonSheet[]): Slot | null;  // party 0..5, then box 0..2 × 0..29
  export function slotLabel(slot: Slot): string;   // 'Party' | 'Box 1'…
  // SaveContext.ts
  export type AddResult = { ok: true; uid: string; slot: Slot } | { ok: false; reason: 'full' };
  export interface SaveApi {
    data: SaveData;
    setOptions(next: Options): void;
    addPokemon(species: PokemonRecord, rank: Rank): AddResult;
    updatePokemon(uid: string, change: (sheet: PokemonSheet) => PokemonSheet): void;
    releasePokemon(uid: string): void;
  }
  export function useSave(): SaveApi;   // suspends until the save has loaded
  // src/test/save.ts
  export function seedSave(data: Partial<SaveData>): void;   // writes into the default memory store before render
  export async function readSave(): Promise<SaveData>;
  ```
- **Behaviour:**
  - The provider loads once. `undefined` becomes `emptySave()`. A value that fails `saveSchema` sets an error state: `useSave()` throws an `Error('Your saved Pokémon couldn't be read.')` for the nearest error boundary, and no write ever happens.
  - Writes are serialized: each change saves the whole document after the previous write finishes.
  - `addPokemon` uses `crypto.randomUUID()` and `firstFreeSlot`, or returns `'full'`.
  - Only screens that call `useSave()` suspend. The Dex never waits for the save.

- [ ] **Step 1: Write the failing tests:**
  - `store.test.ts` (imports `fake-indexeddb/auto`):
    - `IndexedDB store round-trips a save`: save, then load in a new store instance with the same db name.
    - `load is undefined when nothing was saved`.
    - `memory store returns what was saved`.
  - `slots.test.ts`:
    - `first free slot fills the party first`.
    - `then Box 1 slot 0 when the party is full`.
    - `null when party and all 3 boxes are full`: 6 + 90 Pokémon.
    - `slotLabel` gives `'Party'` and `'Box 2'`.
  - `SaveProvider.test.tsx`:
    - `adds a Pokémon and persists it`: add through a tiny consumer, then `readSave()` has 1 Pokémon.
    - `an invalid save is reported and never overwritten`: seed the store's raw value `{version: 99}`. An error boundary shows the message, and the store still holds `{version: 99}` afterwards (no write happened).
    - `saves keep the order of changes`: two quick updates, and the stored result has both.
- [ ] **Step 2: Run** `npx vitest run src/save`. Expected: FAIL.
- [ ] **Step 3:** Run `npm install -D fake-indexeddb`. Implement the files. Wrap `DeviceShell`'s tree in `<SaveProvider store={defaultSaveStore()}>`. Add `afterEach(resetDefaultSaveStore)` to `setup.ts`.
- [ ] **Step 4: Run** `npx vitest run src/save`. Expected: PASS. Then `npm test`: all green (the existing Dex tests must not wait on the save).
- [ ] **Step 5: Commit:** `feat(save): IndexedDB save with memory fallback and SaveProvider`.

### Task 7: Add to Box from the Dex, and the Box list

**Files:**
- Create:
  - `src/dex/components/AddToBox.tsx`
  - `src/box/BoxList.tsx`
  - `src/box/box.module.css`
- Modify:
  - `src/dex/screens/PokemonEntryScreen.tsx`: render `<AddToBox>` under the header.
  - `src/screens/BoxScreen.tsx`: render `<BoxList>` inside `DataBoundary`.
  - `src/routes.tsx`: add `box/pokemon/:uid` → `PokemonSheetScreen` (a placeholder until Task 9 is fine).
  - `src/dex/links.ts`: `sheetHref(uid)` → `/box/pokemon/<uid>`.
- Test: `src/box/Box.test.tsx`

**Interfaces:**
- Consumes: `useSave` and `slotLabel` (Task 6); `SWITCH_FORM_IDS` (Task 1); `isMega` on `PokemonSummary`.
- Produces: `sheetHref(uid: string): string`.
- **Copy:**
  - The button reads "Add to Box". It opens a small form with a "Rank" select (default: the species' suggested rank) and "Add".
  - On success: "Added {name} to your {Party|Box N}." with a link "Open sheet".
  - When full: "Your party and all 3 boxes are full."
  - The Box list has headings "Party" and "Box 1"–"Box 3". Each Pokémon shows its sprite, name (nickname or species), rank and "HP current/max", and links to its sheet. Empty boxes are hidden.
  - Empty state: "No Pokémon yet. Add one from the Pokédex." with a link to `/dex`.
  - The species is missing → the list uses `speciesName` and HP shows "?".

- [ ] **Step 1: Write the failing tests** (`useFixtureData()`):
  - `Add to Box puts Snover in the party`: open `#/dex/pokemon/snover`, click "Add to Box", then "Add". The message "Added Snover to your Party." shows, and `#/box` lists Snover under Party.
  - `the rank picker defaults to the suggested rank`.
  - `a full Box says so`: seed 96 Pokémon, and Add shows the full message.
  - `the Box links each Pokémon to its sheet`.
  - `the empty Box points to the Pokédex`.
  - `Add to Box is hidden on a Mega entry`: `#/dex/pokemon/abomasnow-mega-form`. Colton confirmed that switch-only forms are hidden.
- [ ] **Step 2: Run** `npx vitest run src/box`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run src/box`, then `npm test`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(box): add Pokémon from the Dex and list the Box`.

### Task 8: Options page

**Files:**
- Create: `src/options/OptionsScreen.tsx`
- Modify:
  - `src/routes.tsx`: add the `options` route.
  - `src/shell/DeviceShell.tsx`: a gear link `<Link to="/options" aria-label="Options">` in the device header, styled in `DeviceShell.module.css` like the LEDs.
- Test: `src/options/Options.test.tsx`

**Interfaces:**
- Consumes: `useSave().data.options` and `setOptions` (Task 6); `DEFENSE_OPTIONS` (Task 1).
- **Copy:**
  - A fieldset "Defense (p.27)" with two radios:
    - "Option 1: Defense and Sp. Defense both use Vitality"
    - "Option 2: Defense uses Vitality, Sp. Defense uses Insight"
  - A checkbox "Lethal damage (optional rule, p.27)".
  - Changes save at once. There's no Save button.

- [ ] **Step 1: Write the failing tests:**
  - `the gear opens Options`.
  - `defaults are option 1 and lethal off`.
  - `choosing option 2 is saved`: `readSave()` has `options.defense === 'vitality-insight'`.
  - `lethal damage toggles and is saved`.
- [ ] **Step 2: Run** `npx vitest run src/options`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run src/options`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(options): defense option and lethal damage toggle`.

### Task 9: The sheet: card, vitals, build, battle numbers, bond and notes

**Files:**
- Create:
  - `src/sheet/PokemonSheetScreen.tsx`
  - `src/sheet/useSheet.ts`: loads the species, items, natures, moves and evolutions, and returns `{ sheet, species, derived, update }`.
  - `src/sheet/CardSection.tsx`
  - `src/sheet/VitalsSection.tsx`
  - `src/sheet/BuildSection.tsx`: attributes, social attributes, skills and extra skills.
  - `src/sheet/BattleSection.tsx`: initiative, defenses, pools, weaknesses.
  - `src/sheet/BondSection.tsx`: Happiness, Loyalty, Battle Bond level, Training Points, accessories, notes, Mystery Dungeon.
  - `src/sheet/Stepper.tsx`: a shared −/value/+ control that shows a refusal message.
  - `src/sheet/sheet.module.css`
- Modify: `src/routes.tsx`, replacing the Task 7 placeholder.
- Test: `src/sheet/SheetBuild.test.tsx`

**Interfaces:**
- Consumes:
  - Tasks 2–3 (derived values, changes, `defensiveProfile`), Task 6 (`useSave`), `useDice().open` (Phase 2).
  - `TYPE_EFFECT_DAMAGE`, `STATUS_CONDITIONS`.
  - The existing `Panel`, `Sprite`, `TypeBadge` and `DataBoundary` components.
- Produces:
  - `useSheet(uid: string): { sheet: PokemonSheet; species: PokemonRecord; derived: SheetDerived; update(change: (s: PokemonSheet) => PokemonSheet): void } | { missing: 'pokemon' | 'species'; sheet?: PokemonSheet }`.
  - `Stepper({ label, value, onStep: (delta: 1 | -1) => ChangeResult | void })`.
- **Copy and behaviour** (field list §1):
  - **Card:** sprite, species link to its Dex entry, nickname input, type badges, an ability select (`speciesAbilities`), a rank select, a nature select (shows "Confidence N · keywords"), and a held item input with a datalist of `HeldItems`-pocket item names. Text matching an item name is stored as `{kind:'item'}`, other text as `{kind:'text'}`, and empty text as null. Also status checkboxes, and a status line: "Healthy", the list of statuses, or "Fainted" at 0 HP. Size "0.4 m · 1.3 ft" and weight "6 kg · 13 lb".
  - **Vitals:** "HP current/max" with −/+ (the steppers change `damage`). "Lethal damage" appears only when `options.lethalDamage` is on. "Will current/max" with −/+.
  - **Build:**
    - A heading per budget with "N points left", or "over by N" in the warning colour. Steppers for each attribute (showing "value / cap"), social attribute and skill.
    - Each skill has a "Roll" button. It asks which attribute through a small select (default Strength for Fight skills, Dexterity for Survival, Insight for Social, Strength for extras: builder's call). It calls `dice.open({ pool: attr + skill + extraSkillDice, label: 'Snover · Strength + Brawl' })`.
    - Extra skills: "Add skill" (name input), steppers, and remove.
    - A refused change shows its message in a `role="status"` line under that budget: "You don't have enough points to spend." / "That's already at its limit." / "That can't go any lower."
  - **Battle:** initiative score, with a "Roll initiative" button that shows "Initiative: S + d = T" (one die from `rollDice(INITIATIVE_DICE)`). Defense, Sp. Defense, Evasion pool and Clash pools as numbers. Weaknesses grouped as "Extremely effective (+2)", "Super effective (+1)", "Not very effective (−1)", "Mostly ineffective (−2)" and "No damage", with the numbers taken from `TYPE_EFFECT_DAMAGE`.
  - **Bond:**
    - Happiness and Loyalty steppers (0–5).
    - "Battle Bond level N" (0 shows "None yet").
    - A Training Points number input that clamps at 0.
    - Accessories & Ribbons as a list with add/remove, and Notes as a textarea.
    - A collapsed `<details>` "Mystery Dungeon" holding Bag slots, Instinct ability and Logic ability.
  - **Missing data:** a missing uid shows `NotFound` ("Pokémon", back to `/box`). A missing species shows "{speciesName} isn't in the Pokédex any more, so its sheet can't be shown." with a Release button.

- [ ] **Step 1: Write the failing tests** (`useFixtureData()`, with Snover seeded at Rookie):
  - `the sheet shows Snover's derived numbers`: "HP 5/5", "Will 5/5", "Defense 2", "Initiative 1".
  - `spending past the budget shows the message`: + Strength twice works, the third shows "You don't have enough points to spend.", and Strength stays at 4.
  - `option 2 changes Sp. Defense`: seed `options.defense: 'vitality-insight'` and Insight +1, and the sheet shows "Sp. Defense 3".
  - `lethal damage shows only when the option is on`.
  - `taking damage to 0 shows Fainted`.
  - `Snover lists Fire as extremely effective (+2)`.
  - `a skill roll opens the dice drawer with the pool`: + Brawl, then "Roll" on Brawl with Strength. The drawer is open and its "Number of dice" is 3.
  - `Training Points can't go negative`: typing −5 stores 0.
  - `a sheet whose species left the dataset shows a message`: seed `speciesId: 'missingmon'`, `speciesName: 'Missingmon'`.
  - `edits persist`: change the nickname, then `readSave()` has it.
- [ ] **Step 2: Run** `npx vitest run src/sheet/SheetBuild.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.** Use the existing `Panel` for each section. Inside the screen, sections flow in one column on phones (`@container (max-width: 600px)`) and two columns otherwise.
- [ ] **Step 4: Run** `npx vitest run src/sheet`, then `npm test` and `npm run lint`. Expected: PASS and clean.
- [ ] **Step 5: Commit:** `feat(sheet): pokemon sheet card, vitals, build, battle numbers and bond`.

### Task 10: Moves and the combat panel

**Files:**
- Create:
  - `src/sheet/MovesSection.tsx`: known moves, the add picker, and the limit warning.
  - `src/sheet/CombatPanel.tsx`: the action counter, use buttons, foe defense, last roll, New round, New battle, Battle Bond.
  - `src/sheet/MoveRollResult.tsx`
- Modify: `src/sheet/PokemonSheetScreen.tsx` (mount both).
- Test: `src/sheet/SheetCombat.test.tsx`

**Interfaces:**
- Consumes: Task 4 (`movePools`, `rollMove`, `sheetStats`, the combat functions); `useDice().open` and `useDice().record`; `loadMoves`; `findByName` for the learnset; `RANKS` and `rankIndex`.
- **Moves section:**
  - A list of known moves, each showing type, category, Power, "Accuracy: Strength + Athletic (4)", "Damage: Strength + 2 (5, STAB)" and the effect.
  - Moves with an alternative source show a select to switch it, stored in `KnownMove.choice`.
  - A move not in the species' learnset at or below the current rank shows the tag "Not in learnset".
  - "Add move" shows two groups: "Learnset (up to {rank})" and "All moves", filtered by a name input. Known moves are excluded.
  - Each move has a Remove button.
  - Over the limit: "Knows N moves; the limit is M (Insight + 3)."
- **Combat panel:**
  - "Actions: N / 5", plus a "Foe's Def/Sp. Def" number input (local state, 0 or more, default 0).
  - A "Use" button per known move, plus "Evasion", "Clash (physical)" and "Clash (special)". Both Clash buttons share the `clash` key.
  - A button is disabled when `!canUse`.
  - **Using a move:**
    - If accuracy is known, `rollMove(pools, requiredSuccesses(combat), foeDef)` runs, and the combat action is saved. The roll goes into the last-roll panel (`role="status"`), and is recorded with `dice.record(...)`: accuracy labelled `'{name}: {move} accuracy'`, and damage `'{name}: {move} damage'` when it was rolled.
    - If accuracy is null, the action is saved, and the drawer opens with `{ pool: 0, required, label }` so the player sets the pool by hand.
  - **Evasion and Clash** use their action and open the drawer with `{ pool, label }`, with no required successes, since they match the attacker (p.58). The pool includes `extraSkillDice`.
  - **Last roll panel:**
    - On a hit: "Hit! 3 successes (needed 2)." On a miss: "Missed: 1 success (needed 2)." A crit adds "Critical hit! +2 damage dice."
    - Damage: "Damage: 4 (before type effects)".
    - Dice faces use the existing `DiceFaces` component.
  - "New round" calls `newRound`. "New battle" calls `newBattle`.
  - **Battle Bond button** (only at Battle Bond level 5): reads "Battle Bond". It's disabled after use until New battle. Using it sets `damage` 0, `lethalDamage` 0, `willSpent` 0, `statuses` [] and `battleBondUsed` true, and shows "Battle Bond! Fully healed. It stays conscious at 0 HP until the end of the Round."

- [ ] **Step 1: Write the failing tests** (fixture moves; Snover knows Powder Snow and Leer; `Math.random` mocked):
  - `using a move rolls it, counts the action and greys it out`: "Actions: 1 / 5", the "Use Powder Snow" button is disabled, and the result text appears.
  - `the second action needs 2 successes`: use Leer and then Powder Snow. The result says "needed 2".
  - `a used move button is disabled`: clicking it again doesn't change the counter.
  - `five actions disable everything`. Seed `combat.actionsUsed: 5`, and every Use, Evasion and Clash button is disabled.
  - `New round re-enables moves`.
  - `a critical hit adds the dice`: random gives all 6s. The text shows "Critical hit!", and the damage roll shows `base + 2` dice faces.
  - `Evasion opens the drawer with Dexterity + Evasion`.
  - `foe defense lowers the damage pool but not below 1 die`.
  - `rolls are recorded in the dice history`.
  - `Battle Bond heals once per battle`: seed Happiness 5, Loyalty 5, damage 3 and Sleep. After the click, HP is full, the status is "Healthy", and the button is disabled. New battle enables it again.
  - `adding a move from the learnset and the limit warning`: seed Insight at max with 5+ moves, and the warning text appears.
  - `a move outside the learnset is tagged`.
- [ ] **Step 2: Run** `npx vitest run src/sheet/SheetCombat.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run src/sheet`, `npm test` and `npm run lint`. Expected: PASS and clean.
- [ ] **Step 5: Commit:** `feat(sheet): moves, action counter and one-tap move rolls`.

### Task 11: Evolve and Change Form

**Files:**
- Create: `src/sheet/SpeciesChange.tsx` (Evolve and Change Form buttons, and their confirm panel)
- Modify: `src/sheet/CardSection.tsx` (mount it)
- Test: `src/sheet/SheetEvolve.test.tsx` (fixture data); `src/sheet/SheetForms.test.tsx` (`useRealData()` for Rotom; the real build is slow, so give it the existing 60 s timeout)

**Interfaces:**
- Consumes: Task 5 (`evolutionOptions`, `affordable`, `speedCost`, `requirementText`, `formOptions`, `evolve`, `changeSpecies`); `loadEvolutions`; `loadPokemon`; `speciesAbilities`.
- **Behaviour** (field list §3):
  - **Evolve:**
    - The button shows only when at least one option is `affordable`.
    - The panel (`role="dialog"`, labelled "Evolve") lists the options as radios when there's more than one.
    - A `pick-speed` option shows a "Speed" select (Fast 10, Medium 30, Slow 50), with unaffordable speeds disabled.
    - The requirement shows as a warning: "⚠ {requirement}". It's a reminder only.
    - An "Ability" select appears when the current ability isn't one of the target's.
    - The text: "Evolve into {target}? This spends {cost} Training Points (you have {tp})."
    - Confirm applies `evolve`; Cancel closes. Afterwards, the status line says "{old} evolved into {new}!".
  - **Change Form:**
    - The button shows when `formOptions` isn't empty.
    - The panel (labelled "Change Form") lists the forms, and shows the Ability select when needed.
    - The text: "Change to {form}? This costs nothing." Confirm applies `changeSpecies`.

- [ ] **Step 1: Write the failing tests:**
  - `SheetEvolve.test.tsx`:
    - `no Evolve button without enough Training Points`: Snover with 29 TP.
    - `Snover evolves into Abomasnow for 30`: with 42 TP, the dialog text is "Evolve into Abomasnow? This spends 30 Training Points (you have 42)." After confirming, the species is Abomasnow and TP is 12.
    - `Charcadet shows both evolutions, each with its requirement, for 0 points`.
    - `the ability must be picked when the target lacks it`: Charcadet with Flame Body → Armarouge, whose abilities are Flash Fire and Weak Armor. Confirm is disabled until an ability is picked.
    - `Abomasnow has no Evolve or Change Form button`: Mega edges are ignored.
  - `SheetForms.test.tsx`:
    - `Rotom can change to Heat Rotom and back`.
    - `Oricorio has no Change Form button`.
- [ ] **Step 2: Run** `npx vitest run src/sheet/SheetEvolve.test.tsx src/sheet/SheetForms.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run src/sheet`, `npm test` and `npm run lint`. Expected: PASS and clean.
- [ ] **Step 5: Commit:** `feat(sheet): evolve and change form`.

### Task 12: Docs and a browser check

**Files:**
- Modify:
  - `CLAUDE.md`: notes on `src/save/` (one IndexedDB document; the memory store in tests; `seedSave` and `readSave`; never overwrite an unreadable save), `src/sheet/`, `src/box/`, `src/options/`, and the forms lists in `src/rules/forms.ts`, with the rule that form questions go to Colton.
  - `docs/superpowers/specs/2026-12-11-phase-3-sheet-fields.md` §7: all on/off switches are in 3b (builder's call 10).

- [ ] **Step 1:** Run `npm run build`. Expected: no errors.
- [ ] **Step 2:** Run `npx vite preview --port 4173 --strictPort` in the background. Take headless Edge screenshots of `#/dex/pokemon/snover`, then of a sheet at 1280×900 and 390×844. Check that the sheet reads well inside the glass on both sizes, and that the Box list and Options page show. Stop the preview server by its pid.
- [ ] **Step 3:** Update the docs.
- [ ] **Step 4:** Run `npm test` and `npm run lint`. Expected: green.
- [ ] **Step 5: Commit:** `docs: phase 3a notes`.
