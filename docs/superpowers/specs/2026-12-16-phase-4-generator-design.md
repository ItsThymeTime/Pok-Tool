# Phase 4: GM random Pokémon generator — design

*2026-12-16*

## Intent

The GM needs a wild Pokémon, statted and ready to use, in seconds. The README asks for it ("Generate random Pokémon", "Export randomly generated Pokémon"), and the roadmap's exit for this phase is "the GM can stat a wild Pokémon in seconds" (roadmap §6, Phase 4).

The GM asked for one addition: a choice between a **completely random** stat spread and an **optimized** one. To the GM, "optimized" means **each stat works for the moves the Pokémon has** (GM via Colton, 2026-12-16).

## Already decided

From the roadmap (Colton, 2026-12-10), still standing:
- One screen with two optional inputs, **Pokémon** and **Rank**. A blank input means random. The screen shows which mode is active, e.g. "Random Pokémon · Rookie".
- Megas are never picked at random, but the GM can choose one by name.
- Random Pokémon at a chosen rank: each species' chance is in proportion to its own odds of having that rank.
- Everything random: pick the species first (every allowed species equally likely), then roll its rank.
- Choosing both the Pokémon and the rank is always allowed, even outside the species' usual ranks. The stats still follow that rank's rules.
- The result is the same complete sheet as Phase 3, rules-legal for its rank, with every number taken from `src/rules/`.
- Actions: re-roll, export (Phase 3 file format), send to own Box, copy as text.

New from Colton, 2026-12-16 (these replace the roadmap where they differ):
- **Rank odds are the same for every species, Legendaries included:** one rank below, the suggested rank, or one rank above, at 20 / 60 / 20. At Starter or Champion the missing side's 20 goes to the suggested rank (80 / 20). The separate Legendary rule (one rank below and up, equal odds) is dropped.
- **Two stat modes, Random and Optimized.** Both set the attributes, skills and moves. In Random mode, social attributes are completely random. In Optimized mode, social points go to the social attributes its moves roll, and any left over are random.
- **Optimized order:** pick the species, then the rank, then the moves, and only then the attributes, skills and social attributes, fitted to those moves.
- **Optimized moves make sense together** (Colton, 2026-12-16). What that means in detail is the proposal under "Optimized mode" below.
- **Optimized move count:** count Insight + 3 from its starting Insight. If the stats then raise Insight, fill the extra slots with more random moves.
- **Optimized works when the Pokémon input is blank too.**
- **Moves:** as many as it can know (Insight + 3, p.113), from its rank or lower (p.44), including at least one damaging move if it has one.
- **Ability:** rolled from Ability 1 and Ability 2 only. Hidden and event abilities never come up, but the GM can switch to one on the sheet, as players can.
- **Happiness 2, Loyalty 1**, the book's values for a newly caught Pokémon (p.103).
- **Never picked at random** (they can still be chosen by name):
  - Megas
  - Primal Groudon and Kyogre, Ultra Burst Necrozma, Crowned Zacian and Zamazenta, Battle Bond Greninja
  - the "Egg" entry
  - forms that appear mid-battle: Blade Aegislash, Zen Darmanitan (regular and Galarian), Core Minior, Swarm Wishiwashi, No Ice Eiscue, Hero Palafin, Pirouette Meloetta, Terastal and Stellar Terapagos, Eternamax Eternatus

  Their normal forms (Shield Aegislash, Zero Palafin…) stay in. Every other form and regional variant can be picked.
- **The GM can edit the generated Pokémon** before sending it to the Box.
- **A Mega can be exported and sent to the Box.** In the Box it arrives as its normal form.
- **One Pokémon at a time.** Generating several for an encounter is left for later.

## Scope

### Goals
- The generator screen at `#/gm`, in place of the placeholder `src/screens/GmScreen.tsx`.
- Rank odds, species pick, and the Random and Optimized builds, as pure functions in `src/game/`, tested.
- The generated Pokémon shown in the full Pokémon sheet editor, held in memory, with Re-roll, Send to Box, Export and Copy as text.
- `src/rules/` updated: the Legendary rule removed, plus the new values below.
- The roadmap updated to match the 2026-12-16 decisions.

### Non-goals
- Generating several Pokémon at once.
- Hidden or event abilities at random.
- Held items, nicknames, Training Points: left empty or 0, for the GM to fill in.
- Keeping an unsent result across a reload.
- Pokémon not in the dataset (homebrew is Phase 6).

### Anti-goals
- A generated build that breaks its rank's rules: over a budget, past an attribute limit or the skill limit, or with more moves than it can know.
- A move from above its rank.
- A random pick of something on the excluded list.
- Generating or editing on the GM screen writes to the player's save before Send to Box is pressed.

## Approaches

How the GM edits the result:

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | The GM screen reuses the existing Pokémon sheet sections, fed by a generated Pokémon held in memory instead of the save. | The full editor and move rolls the group already knows, and the save format doesn't change. The GM screen must hide the parts that only make sense for a saved Pokémon. An unsent result is lost on reload, like the dice history. |
| B | Put the generated Pokémon in a hidden draft spot in the save, and edit it on the normal sheet screen. | Survives a reload, but changes the save format (a version bump, and backups carry the draft), and every edit writes to storage. |
| C | A smaller editor of its own on the GM screen. | Independent of the sheet code, but a second set of editing rules to keep in step, and no move rolls unless rebuilt. |

Colton picked **A** on 2026-12-16.

## The design

### Rules values (`src/rules/`)
- `generator.ts`: remove `LEGENDARY_RANK_OFFSET_BELOW`. `STANDARD_RANK_SPREAD`, `SUGGESTED_RANK_WEIGHT` and `ADJACENT_RANK_WEIGHT` now apply to every species. Its test in `rules.test.ts` changes to match.
- Add `CAUGHT_HAPPINESS = 2` and `CAUGHT_LOYALTY = 1` (p.103) next to the starter values in `characters.ts`.
- Add the excluded list as named `_id`s (`GENERATOR_EXCLUDED_IDS`). It includes `SWITCH_FORM_IDS` by reference, so a form added there is excluded here too. Megas are excluded by `isMega`, as everywhere else.

### Rank odds
`rankOdds(suggested)` gives each rank a weight. For a Standard species that's Rookie 20, Standard 60, Advanced 20. For Starter it's Starter 80, Rookie 20, and for Champion it's Master 20, Champion 80. The numbers come only from the three constants above.

### Picking the species
- The allowed list is every Pokémon in the index that isn't a Mega and isn't on the excluded list.
- **Rank blank:** each allowed species is equally likely. Its rank is then rolled with `rankOdds`.
- **Rank chosen:** each allowed species is weighted by its own weight for that rank. Species with weight 0 can't appear.
- **Pokémon chosen:** that species, from the full list, Megas and excluded forms included. With the rank blank, its rank is rolled with `rankOdds`.

### Building the sheet
Both modes start from `createSheet` (no nickname, no held item, 0 Training Points), then set:
- **Nature:** random from the 25.
- **Ability:** random from Ability 1 and Ability 2, whichever exist.
- **Happiness and Loyalty:** `CAUGHT_HAPPINESS`, `CAUGHT_LOYALTY`.
- **Social attributes** in Random mode: each of the rank's points goes to a random social attribute that isn't at 5. Optimized mode is below.

**Random mode**, in this order:
1. **Attributes:** each of the rank's points goes to a random attribute that isn't at its limit (the species' max, +2 at Champion).
2. **Skills:** each of the rank's points goes to a random skill that isn't at the rank's skill limit.
3. **Moves:** from its learnset at its rank or lower, pick at random up to Insight + 3, using its Insight after step 1. If it can learn any damaging move (Category Physical or Special) at that rank, at least one is damaging. Learnset entries that don't resolve to a move (Mew's "Any Move") are skipped. A species with fewer moves than slots gets all of them.

**Optimized mode**, in the order the GM asked for:
1. **Moves that make sense together.** This definition is **my proposal, to confirm with Colton and the GM**:
   - **Lean:** the Pokémon leans Physical or Special, whichever of its Strength and Special has the higher max. On a tie, it leans toward the category with more damaging moves it can learn at its rank. If that's tied too, the lean is picked at random.
   - **How many:** Insight + 3 from its **starting** Insight (Colton, 2026-12-16).
   - **Mix:** at most a third of the slots, rounded down, are support moves. The rest are damaging moves of its lean. The share is a named value in `src/rules/generator.ts` (`OPTIMIZED_SUPPORT_SHARE`), so it can be tuned.
   - **Order of choice:** damaging moves of its lean that match one of its types come first. Next come damaging moves of its lean of other types, preferring a type it doesn't have yet. Support moves fill their share. Within each group the pick is random.
   - **Fallbacks:** if there aren't enough moves of a kind, the slots go to the next group, and only then to damaging moves of the other category. A Pokémon with no damaging moves at its rank gets support moves only.
   - Moves from its rank or lower, and at least one damaging move if it has one, as in Random mode.
2. **Attributes:** the points go to the attributes those moves roll: each move's accuracy attribute, and its damage attribute if it has one. Each point goes to whichever of those attributes the most moves use, among those not yet at their limit, so the points follow the move pool. Where a move gives a choice ("Strength/Dexterity"), it counts toward the one the Pokémon is higher in. Points left over once those are at their limits go to Vitality, then Insight, then Dexterity **(my call)**.
3. **Skills:** the same way, over the skills its moves roll for accuracy, up to the skill limit. Points left over go to Evasion, then Alert, then Clash **(my call)**. Skills that aren't Pokémon skills (Empathy, Medicine, Throw) and accuracy values that aren't attributes (Will, "SameAsBaseMove") are ignored.
4. **Social attributes:** the same way, over the social attributes its moves roll for accuracy (Tail Whip rolls Cute). A choice ("Tough/Cute") counts toward the one it's higher in. Points left over, or all of them when no move rolls a social attribute, go at random, as in Random mode (Colton, 2026-12-16).
5. **Extra move slots:** if step 2 raised its Insight, the new slots are filled with random moves from its rank or lower that it doesn't know yet (Colton, 2026-12-16).

Ties in Optimized mode are broken at random, so two Pokémon of one species at one rank can still differ.

**Points that can't be spent:** every Legendary starts with each attribute at its max, so below Champion its attribute points can't be spent. The budget shows them as points left, and the GM screen says why: "Every attribute is at its limit." **(my call)**.

All random choices take a random-number function as an argument, so tests can fix the outcome.

### The GM screen (`#/gm`)
```
GM tools
Pokémon [ any ▾ (searchable) ]   Rank [ any ▾ ]
Stats   ( Random | Optimized )
                     [ Generate ]
Random Pokémon · Rookie · Optimized
┌ the Pokémon sheet: card, vitals, build, moves, combat … ┐
[ Re-roll ] [ Send to Box ] [ Export ] [ Copy as text ]
```
- The Pokémon input searches by name, like the Dex search, and lists every Pokémon, Megas included.
- **Generate** and **Re-roll** both make a new Pokémon from the current inputs. A blank input stays random each time. Re-roll replaces any edits, without asking **(my call)**.
- The mode line reads "Random Pokémon · Random rank", "Random Pokémon · Rookie", "Pikachu · Random rank" or "Pikachu · Rookie", followed by the stat mode.
- **The stat mode defaults to Random** and keeps the GM's last choice for the session **(my call)**.

### Editing the result
- A GM provider sits in the device shell above the routes, as `DiceProvider` does, and holds the inputs and the current Pokémon. The result survives moving between screens and is lost on reload.
- The provider builds the same bundle every sheet section takes today (sheet, species, derived numbers, update), from memory instead of the save. The sections stay the same. The bundle has no trainer, and its Battle Bond standing is the Pokémon's own level, with no party cap.
- **Hidden on the GM screen:** Release, Evolve (it spends Training Points and stones from the trainer's bag), the Battle form row (it needs the trainer's Key Stone), and the "ranked past its trainer" warning. Change Form, the moves, the action counter, New round, New battle and every roll stay **(my call)**.
- The Options page's Defense option still applies, as on any sheet.

### The actions
- **Send to Box:** saves a copy through `importPokemon(…, { replace: false })` in the first free slot, with "Sent to Box 2 · Open sheet". When every slot is full: "Your party and boxes are full." The GM result stays on screen. Send to Box stays available, and each press adds another copy **(my call)**.
- **A Mega sent to the Box** becomes its normal form first: the species is the Mega's `From` in the evolution data. Attribute points carry over as they do when evolving, cut to the normal form's limits, with the cut points shown as points left. If the normal form doesn't have the Mega's ability, it gets a random one of its Ability 1 and Ability 2 **(my call)**. Everything else carries over unchanged. The result on the GM screen stays a Mega.
- **Export:** the existing export (`pokemonContent()` with `useExport()`), so the file is the Phase 3 single-Pokémon format. A Mega exports as a Mega.
- **Copy as text:** a plain-text block for pasting into notes or chat, with name, rank, types, ability, nature, HP, Will, attributes, social attributes, the skills above 0, Defense and Special Defense, Initiative, Evasion and Clash, and moves with their accuracy and damage pools **(my call on the contents)**.

## Left to the builder
- File layout. Suggested: logic in `src/game/generator.ts`, the screen and provider in `src/gm/`, with the route pointing there.
- How the sheet sections learn to hide the save-only parts (a flag on the bundle, or leaving out the props).
- The text layout of Copy as text.
- Test strategy. Minimum bar: unit tests for rank odds (every suggested rank, including both edges), the species weights, the excluded list, and both builds staying within every budget and limit over many seeds. Also an app test for generate → edit → send to Box, and one for a Mega arriving as its normal form.

## Open questions
1. **What "moves that make sense together" means.** The proposal under "Optimized mode" (lean, mix, order of choice) is the builder's reading of Colton's answer, not yet confirmed by Colton or the GM.
