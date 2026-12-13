# Phase 3b-2: Battle forms and Battle Bond — design

*2026-12-13*

## Intent

Players run Mega Evolution, the other battle forms and Battle Bond from the Pokémon sheet, without tracking Key Stone charges, the original form's HP or the party's Battle Bond cap by hand. The rules were approved by Colton on 2026-12-11 in `2026-12-11-phase-3-sheet-fields.md` (§1 "Battle Bond", §3 "Battle forms: a switch, not an evolution"); that list is the authority. This document covers how it's put together and the choices the field list leaves open.

3b-2 is the second half of Phase 3b (Colton, 2026-12-12). It needs the trainer from 3b-1 (the Key Stone, the trainer's rank, the team section).

## Scope

### Goals
- An on/off switch for every battle form: the 48 Megas, Primal Groudon and Kyogre, Ultra Burst Necrozma, Battle Bond Greninja, Crowned Zacian and Zamazenta.
- A locked switch says what's missing.
- Mega Evolving spends the trainer's Key Stone charge and the Pokémon's Will. "Stay Mega?" on New round spends a charge to keep it.
- Mega, Primal and Ultra Burst keep the original form's HP, Will and statuses apart, as the book says (p.622).
- The party Battle Bond cap, with a holder picker on the trainer sheet for ties.
- The "ranked past its trainer" warning on the Pokémon sheet.
- The two dataset fixes: Latios's Mega Stone, and where Ultra Burst comes from.
- Existing saves keep loading unchanged.

### Non-goals
- Redistributing points in a battle form. The book allows it (p.622); Colton decided against it (2026-12-11).
- Battle Bond level 1–4 effects: the app only shows the level, as in 3a.
- Dynamax, Terastallization, Z-Moves (p.612). Not in the field list.
- Checking the trainer's rank before a Pokémon's rank goes up. It's a warning only.
- Moving Pokémon between party and box (3c).

### Anti-goals
- Switching a form on and off loses attribute points, the ability, or the original form's damage.
- Mega Evolving spends a charge without changing the Pokémon, or the other way round, because the two changes are written separately.
- An old save fails to load because of the new fields.

## Approaches considered

There was one sensible way to build the switch: the Pokémon's `speciesId` becomes the form's `_id` while it's on, so every derived number, the sprite, the type and the Dex link follow without special cases, and the sheet remembers what to go back to. The alternative, keeping the base species and overlaying the form's stats, would touch every place that reads `species`.

The one open rules choice was what **New battle** does to a battle form:

| | Choice | Trade-off |
|---|---|---|
| **A (chosen)** | New battle ends a Mega or Ultra Burst. Primal, Crown and Battle Bond Greninja stay on until switched off. | A Mega needs a charge every round, so carrying it into a new battle for free makes no sense. The others have no running cost. |
| B | New battle leaves every form alone; only "Stay Mega?" ends a Mega. | One fewer rule, but a Mega could cross battles without paying. |
| C | New battle ends every battle form. | Simple, but undoes forms that have no cost and that the player may want to keep. |

Colton picked **A** on 2026-12-13.

## Decided (by Colton)
- Everything in field list §3 "Battle forms" and §1 "Battle Bond": the forms, what unlocks each, what turning it on spends, which keep HP apart, "Stay Mega?", the party cap, ties picked by the player, boxed Pokémon uncapped, the Battle Bond button.
- Points aren't redistributed in a battle form (2026-12-11).
- New battle ends a Mega or Ultra Burst only (2026-12-13).
- Rank above the trainer's is allowed, with a warning (field list §1, Card).

## The design

### Which forms, and where they come from

A Pokémon's battle forms are found from the evolution data plus `src/rules/forms.ts`:

| Form | Found by | Kind |
|---|---|---|
| Megas | Edges with `kind: 'Mega'` from the Pokémon. Charizard and Mewtwo have two (X and Y). | `mega` |
| Primal Groudon, Primal Kyogre | `SWITCH_FORM_IDS` target of an edge from the Pokémon | `primal` |
| Ultra Burst Necrozma | Same, from Dusk Mane or Dawn Wings (after the fix below) | `ultra-burst` |
| Battle Bond Greninja | Same, from Greninja | `battle-bond` |
| Crowned Zacian, Zamazenta | Same | `crown` |

`src/rules/forms.ts` gains a table giving each non-Mega switch form's kind, and the item that unlocks it where there is one (`necrozma-ultra-burst-form` → `ultranecrozium-z`). `SWITCH_FORM_IDS` is derived from it, so the Dex's "Add to Box" check keeps working.

### Unlocking

A locked switch is shown disabled, with the reason as text next to it. Reasons are checked in this order and the first one shown:

| Kind | Unlocked when | Locked text |
|---|---|---|
| `mega` | Held item is the edge's Mega Stone (Rayquaza: knows Dragon Ascent, `dragon-ascent`) | "Needs Charizardite X held" / "Needs to know Dragon Ascent" |
| | and there's a trainer with a Key Stone | "Needs a trainer with a Key Stone" |
| | and the Key Stone has a charge | "No Mega charges left" |
| | and the Pokémon has Will to spend | "Needs 1 Will" |
| `primal`, `crown` | Always | — |
| `ultra-burst` | Holding Ultranecrozium Z | "Needs Ultranecrozium Z held" |
| `battle-bond` | Battle Bond level 5 after the party cap, and Battle Bond not used this battle | "Needs Battle Bond level 5" / "Battle Bond already used this battle" |

The held item matches when it's a dataset item whose name, normalized (`src/data/normalize.ts`), equals the edge's item name, or free text that normalizes to it.

### Switching on

1. The original form's **build** is remembered: its species `_id` and name, attribute points and ability.
2. For `mega`, `primal` and `ultra-burst`, the original form's **damage, lethal damage, spent Will and statuses** are remembered too, and the battle form starts with none of them (full HP and Will, healthy).
3. The Pokémon becomes the form: `speciesId`, `speciesName`, the form's ability (every battle form has exactly one in the dataset; the current ability is kept if the form has it), and the attribute points trimmed to the form's limits the same way evolving does (`changeSpecies`).
4. Costs:
   - `mega`: 1 Key Stone charge and 1 Will. The Will comes off the original form (book p.622: the original keeps its spent Will), so it's added to the remembered spent Will before the Mega starts full. The charge and the Pokémon change are one save write.
   - `battle-bond`: full HP and Will and no statuses (shared track, so this stays), and Battle Bond is marked used for this battle.
   - `primal`, `ultra-burst`, `crown`: nothing.
5. Turning a form on doesn't use an action (p.622).

### Switching off

The Pokémon goes back to the remembered species, attribute points and ability exactly. For `mega`, `primal` and `ultra-burst`, the remembered damage, lethal damage, spent Will and statuses come back, and the battle form's are dropped. For `battle-bond` and `crown` the HP, Will and statuses stay as they are. Ultra Burst goes back to Dusk Mane or Dawn Wings, whichever it came from.

### What ends a form
- The player's **Switch off** button, any time.
- **New round** on a Mega asks "Spend 1 Mega charge to stay Mega?" with Yes and No. The round's actions reset at once; the question stays until answered. Yes spends 1 charge (no Will). No switches it off. With no trainer, no Key Stone or no charge left, there's no question: the Mega ends and the sheet says "Out of Mega charges: {name} is back to normal."
- **New battle** ends a Mega or Ultra Burst (switch off as above), then resets the actions and the Battle Bond use as today. Primal, Crown and Battle Bond Greninja stay on.

### On the sheet

A **Battle form** row in the Combat panel, shown only when the Pokémon has a battle form or is in one:

```
Battle form
 [Mega Charizard X]  ⚠ Needs Charizardite X held
 [Mega Charizard Y]  ✓
```

While a form is on, the row shows "In {form name}" and a **Switch off** button instead, and the Stay Mega question appears under the New round button when it's pending. Only one form can be on at a time.

- **Greninja:** at Battle Bond level 5, the Battle Bond button turns the form on (that's its once-per-battle heal); there's no separate Greninja switch button. In the Battle Bond form, the row shows "In Battle Bond Greninja" and Switch off.
- **Evolve and Change Form** are hidden while a battle form is on.
- A short status message confirms each switch: "{name} Mega Evolved into Mega Charizard X!", "{name} is back to normal."
- A boxed Pokémon can use its switches too; the book ties battle forms to the held item and the Key Stone, not the party **(builder's call)**.
- Change Form's remembered builds (`formBuilds`) aren't touched by a battle form. Dusk Mane → Ultra Burst → off comes back to Dusk Mane with its Change Form memory intact.
- With top level 0 (nobody has a Battle Bond level), nothing is capped.

### The party Battle Bond cap

Only party Pokémon are capped (`slot.area === 'party'`, slot order).

- Top level = the highest uncapped level in the party. The holder is the chosen lead if they're in the party and at the top level, otherwise the first party Pokémon at the top level.
- The holder shows its level. Every other party Pokémon is capped at top − 1 (never below 0).
- A boxed Pokémon shows its own level, marked "(in the box)".
- The sheet's Bond section shows "Battle Bond level 2 (capped: Pikachu holds level 3)" when capped. The Battle Bond button and the Greninja switch use the capped level.
- **Lead picker:** on the trainer sheet's Team section, when two or more party Pokémon tie at the top level, a "Battle Bond lead" select lists them. Otherwise the section shows "Battle Bond lead: {name}, level N" when anyone has a level. The choice is saved as the trainer's `battleBondLead` (a Pokémon uid, or null). With no trainer, the default holder applies and there's no picker.

### Ranked past its trainer

When there's a trainer and the Pokémon's rank is higher in `RANKS` order, the Pokémon sheet's Rank field shows "⚠ Ranked past its trainer ({trainer's rank})". Nothing is blocked.

### Save
- `PokemonSheet` gains an optional `battleForm`: the form's kind, the remembered base (species `_id`, name, attribute points, ability) and, for separate-track kinds, the remembered damage, lethal damage, spent Will and statuses. Absent means no form is on. It also gains an optional `stayMegaPending: boolean` (or it lives in `combat`; builder's call) so the question survives a reload.
- `TrainerSheet` gains `battleBondLead: string | null`, defaulting to null in zod so existing trainers load.
- Both are optional or defaulted, the save version stays 1, the same approach as `formBuilds` and `keyItems`.
- A new save action changes a Pokémon and the trainer in one write (Mega Evolving, staying Mega). It does nothing to the trainer when there is none.

### Dataset fixes

Applied in the data build (`scripts/data/evolutions.ts`), from a named fix list, so the app and the Dex's evolution view both see the corrected data:
- `latios` → `latios-mega-form`: item **Latiosite** (dataset: Latiasite).
- Ultra Burst: the `necrozma` → `necrozma-ultra-burst-form` edge is replaced by edges from `necrozma-dusk-mane-form` and `necrozma-dawn-wings-form`.

Each fix logs a `stale-fix` build warning when the data no longer looks wrong (the edge is already right, or missing), so it's noticed and removed, like `BOOK_SPRITE_FIXES`.

### New `src/rules/` values
- `MEGA_CHARGE_COST = 1`, `MEGA_WILL_COST = 1`, `STAY_MEGA_CHARGE_COST = 1` (p.622).
- The battle form table (kinds, unlock items, which keep HP apart) in `forms.ts`.
- The Dragon Ascent move `_id` for Rayquaza.
- Which kinds New battle ends (`mega`, `ultra-burst`: Colton, 2026-12-13).

## Left to the builder
- Module layout: the form logic is pure and goes in `src/game/` (e.g. `battleForms.ts`, plus a party bond function beside `bond.ts`), tested without React; no number literals there.
- The exact shape of the remembered state and of the combined save action.
- Exact copy beyond what's quoted, matching the sheet's wording.
- Test coverage in 3a's style: logic in `src/game/`, app tests with `useFixtureData()` and `renderApp`. The fixture data needs a Mega, a Primal, Necrozma's forms, Greninja and a Crown form.

## Review focus
1. Mega on, take damage, Mega off: the original's HP, Will (minus 1) and statuses are back, and its points and ability are exactly as before.
2. A failed or refused Mega Evolve spends no charge and no Will.
3. Two party Pokémon at level 5: one holds 5, the other shows 4; picking the other as lead swaps them. A boxed one at 5 still shows 5.
4. New round on a Mega with 0 charges ends it; New battle ends a Mega and Ultra Burst but not Primal.
5. An old save (no `battleForm`, no `battleBondLead`) loads and isn't rewritten.
