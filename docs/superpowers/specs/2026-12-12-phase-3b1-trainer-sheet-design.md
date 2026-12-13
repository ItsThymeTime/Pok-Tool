# Phase 3b-1: Trainer sheet — design

*2026-12-12*

## Intent

Players keep their trainer in the tool instead of on paper, next to their Pokémon. The roadmap's goal is "players can create and export their trainer (corebook p.42–43)". The fields were approved by Colton on 2026-12-11 in `2026-12-11-phase-3-sheet-fields.md` §2; that list is the authority for what goes on the sheet. This document covers how the sheet is put together and the choices the field list leaves open.

## Scope

Phase 3b is split into two plans (Colton, 2026-12-12):
- **3b-1 (this design):** the trainer sheet, including the Key Stone and the live team.
- **3b-2 (later):** the on/off battle-form switches (Mega, Primal, Ultra Burst, Battle Bond Greninja, Crown), "Stay Mega?" on New round, the party Battle Bond cap and holder picker, the "ranked past its trainer" warning, and the dataset fixes for Latiosite and Ultra Burst. 3b-2 needs the trainer (Key Stone, trainer rank), so it comes second.

### Goals
- One trainer per save, with every field in §2 of the field list.
- A compact trainer card heads the Box screen. Tapping it opens the full sheet.
- Point budgets work exactly like the Pokémon sheet's: "N points left", + refused past the budget, "over by N" after lowering age or rank, no stored value ever changed by a lowered budget.
- Skill rolls open the dice drawer with the pool, like the Pokémon sheet.
- Existing saves keep loading unchanged.

### Non-goals
- Moving Pokémon between the party and the boxes. Until 3c, the party is the first six slots, filled in the order Pokémon were added (Colton, 2026-12-12: "We can wait for 3c").
- Everything listed under 3b-2.
- Export and import (3d).
- Statuses, Initiative, Defense or move rolls for the trainer. The field list gives the trainer HP and Will only.
- Deleting or replacing the trainer. One trainer per save; starting over is a 3d concern (import / new save).

### Anti-goals
- An existing save fails to load, or loses data, because of the new trainer field.
- A budget can be overspent, or lowering age/rank silently deletes points.
- A large picture makes every save write slow.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | **Two plans:** 3b-1 trainer sheet, then 3b-2 battle forms and Battle Bond. | Each plan is about the size of 3a. The trainer is usable as soon as 3b-1 lands. 3b-2 builds on a finished trainer. |
| B | One plan for all of 3b. | Same work, but nothing is usable until everything is done, and the review is twice the size. |

Colton picked **A** on 2026-12-12.

For the layout, the builder proposed a compact card on the Box screen that opens the full sheet on its own page, so the Pokémon list isn't pushed far down on phones. Putting the whole sheet above the Box list was the alternative.

## Decided (by Colton)
- All fields, sources and formulas in field list §2.
- Point budgets can't be overspent (field list §1, "Point budgets").
- The nature shows its keywords, not its Confidence (2026-12-12, same as the Pokémon sheet).
- Party membership waits for 3c (2026-12-12).
- Two plans, trainer sheet first (2026-12-12).
- Potions: counts per kind, plus one open bottle with its units left (2026-12-12).

## The design

### Screens

**Box screen.** The trainer card sits above the party and box lists.

```
┌ Trainer ───────────────────────────────────┐
│ [pic]  Ash Ketchum            Rookie · Teen│
│        HP 6/6   Will 4/4   ₽ 2,000         │
│  [mon][mon][mon][mon][mon][mon]            │  ← the team (party), small sprites
└────────────────────────────────────────────┘
```

With no trainer yet, the card says "No trainer yet" and has a **Create trainer** button. It creates a trainer with the defaults below and opens the sheet. **(builder's call)**

**Trainer sheet** at `#/box/trainer`. Sections in `Panel`s, one column on phones (`@container (max-width: 600px)`), two otherwise, same as the Pokémon sheet:

1. **Card:** picture (upload / remove), character name, player name, rank, age, money. (No League / Trainer's Licence: Colton, 2026-12-12.)
2. **Vitals:** HP current/max with −/+, Lethal damage when the option is on, Will current/max with −/+.
3. **Build:** Attributes (Strength, Dexterity, Vitality, Insight), Social attributes, Skills (Fight, Survival, Social, Knowledge, Extra), each with its budget heading, steppers and Roll buttons.
4. **Character:** nature (select; shows keywords), achievements (list: text + done tick, add/remove).
5. **Backpack:** Big Pocket, Potions Pocket, Small Pocket.
6. **Badges and Key Items:** Gym Badge Case (list of names, add/remove), Key Items (list of names, add/remove: a bike, a fishing rod…; Colton, 2026-12-12), Key Stone.
7. **Team:** the party, live.

A missing trainer at `#/box/trainer` (typed URL) shows the same "No trainer yet" card with Create trainer.

### Defaults for a new trainer
Field list §2 and `src/rules/`: rank `DEFAULT_TRAINER_RANK` (Rookie), age `DEFAULT_TRAINER_AGE` (Teen), money `STARTING_MONEY` (2,000), attributes and social at their start of 1, skills 0, no damage or Will spent, Key Stone not owned with `KEY_STONE_CHARGES` charges, all text and lists empty, no nature, no picture.

### Numbers (all derived; field list §2)
- **Max HP** = `HUMAN_BASE_HP` + Vitality, + `HIGH_RANK_BONUS.derivedStatBonus` at Master/Champion.
- **Max Will** = Insight + `WILL_BONUS`, + the same high-rank bonus.
- **Attributes:** start `HUMAN_ATTRIBUTE_START`, cap `HUMAN_ATTRIBUTE_LIMIT`, + `CHAMPION_ATTRIBUTE_LIMIT_BONUS` for a Champion. Budget = `AGE_TABLE[age].attributePoints` + `RANK_TABLE[rank].attributePoints`.
- **Social:** start `SOCIAL_ATTRIBUTE_START`, cap `SOCIAL_ATTRIBUTE_LIMIT`. Budget = age + rank social points.
- **Skills:** 0 to `RANK_TABLE[rank].skillLimit`; budget `RANK_TABLE[rank].skillPoints`. Extra skills share that budget and limit (same as 3a's builder's call 4).
- HP and Will are stored as damage taken and Will spent, as on the Pokémon sheet, so a lower max never leaves them out of range.

### Skill rolls
Same as the Pokémon sheet: each skill has a Roll button with an attribute select (trainer attributes and social attributes). The drawer opens with attribute + skill + `HIGH_RANK_BONUS.extraSkillDice` at Master/Champion, labelled "{character name} · {attribute} + {skill}". Default attributes **(builder's call)**: Fight → Strength, Survival → Dexterity, Social → Insight, Knowledge → Insight, Extra → Strength.

### Backpack
- **Big Pocket and Small Pocket:** lists of entries, each an item name with a quantity (−/+, at least 1; − at 1 asks to remove it, or a separate remove button **(builder's call)**). The name input has a datalist of **every** dataset item, since the dataset's `Pocket` values (HeldItems, Medicine, …) don't map to Big/Small **(builder's call)**. Text matching an item name is stored as an item reference, other text as free text, like the held item on the Pokémon sheet.
- **Potions Pocket.** A bottle heals its total over one or more uses, so a partly used bottle is tracked (Colton confirmed, 2026-12-12). A count for each of Potion, Super Potion and Hyper Potion, and one **open potion**: which kind, and its units left (0 to that potion's `HealthRestored`). Each kind has an "Open one" button that takes one from its count and makes it the open potion at full units, replacing the previous open potion. Units per potion come from the dataset (`potion`, `super-potion`, `hyper-potion` records' `HealthRestored`), not from rules. The three potion `_id`s go in `src/rules/` as a named list. Max Potion isn't in the field list, so it isn't shown.

### Key Stone
A "Has a Key Stone" checkbox. When ticked: "Mega charges N / 10" with −/+ (0 to `KEY_STONE_CHARGES`) and a **Recharge** button that sets it to `KEY_STONE_CHARGES`. Spending charges by Mega Evolving comes in 3b-2.

### Team
The party (slot area `party`), in slot order, up to `PARTY_SIZE`: sprite, nickname or species name, rank, held item name, and current/max HP. Each links to that Pokémon's sheet. It reads the save, so it's always live; there's no copy. Empty party: "No Pokémon in the party yet." A party member whose species left the dataset shows its saved name and "HP ?", as the Box list does.

### Picture
- A file input (`accept="image/*"`) and a Remove button.
- The image is scaled down in the browser so its longer side is at most a UI limit (proposal: 256 px), re-encoded (JPEG or WebP), and stored in the save as a data URL. This keeps every save write small and puts the picture in 3d's export for free. The limit is a UI choice, so it goes with the other UI limits, not in `src/rules/`.
- An image that can't be read shows "That picture couldn't be read." and changes nothing.

### Save
- `SaveData` gains `trainer?: TrainerSheet`. Absent means no trainer yet. The save version stays 1, and the field is optional in the zod schema, the same approach used for `formBuilds`, so every existing save still validates **(builder's call)**.
- The trainer is validated by its own zod schema, as strict as the Pokémon sheet's.
- Edits go through the existing `useSave()` update path, so write failures, the other-tab banner and the unreadable-save protection all apply unchanged.

### Shared logic
The trainer's budgets, caps and −/+ refusals follow the same rule as the Pokémon sheet's. The logic that's common to both (a budget from total and spent, a stepped value with a cap and a refusal reason) is pulled out of `src/game/pokemonSheet.ts` into a shared module and used by both sheets, rather than copied. The existing `Stepper`, `RefusalArea` and budget heading are reused. The trainer's own logic (`createTrainer`, `deriveTrainer`, change functions) goes in `src/game/trainerSheet.ts`, with no number literals (ESLint).

### New `src/rules/` values
- Trainer skills by group: Fight (Brawl, Throw, Weapons, Evasion), Survival (Alert, Athletic, Nature, Stealth), Social (Empathy, Etiquette, Intimidate, Perform), Knowledge (Crafts, Lore, Medicine, Science) (p.42).
- Trainer attributes: Strength, Dexterity, Vitality, Insight (p.22, p.42).
- `KEY_STONE_CHARGES = 10` (p.622). (3b-2 adds the Mega costs.)
- The potion `_id`s for the Potions Pocket.

## Left to the builder
- Component and file layout under `src/trainer/`, and the shape of the shared budget module.
- Exact copy beyond what's quoted here, matching the Pokémon sheet's wording.
- Image re-encoding details, and how to test the picture path in jsdom (canvas isn't available there, so the resize step should be injectable or mocked).
- Test coverage, following 3a's style: logic in `src/game/` tested without React, app tests with `useFixtureData()` and `renderApp`.

## Review focus
1. An old save with no `trainer` loads, shows "No trainer yet", and isn't rewritten until the player creates one.
2. Lowering age (Adult → Child) or rank after spending points shows "over by N", refuses +, allows −, and changes no stored value.
3. Max HP or Will dropping below what's been taken shows 0, never negative.
4. The team updates when a party Pokémon's HP or nickname changes on its sheet.
5. A large picture is stored at the reduced size.
