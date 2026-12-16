# Phase 3: sheet field list

The roadmap says "Colton reviews the field list before the editor is built." This is that list. It covers every box on the corebook's Pokémon sheet (p.44–45, printable p.651) and trainer sheet (p.42–43, printable p.650), plus the rules from other pages that the sheets depend on. Colton's answers from 2026-12-11 are folded in. Lines marked **(my call)** are the builder's choices; Colton can overrule them.

Each field's **Source** column says where its value comes from:
- **Input:** the player types or picks it.
- **Dex:** pre-filled from the dataset when the Pokémon is added. The player can still change it, unless the row says otherwise.
- **Derived:** worked out by the app from other fields, using values in `src/rules/`. Never typed in.

## 0. Options page
There's a new **Options** screen, reachable from a gear button on the device **(my call)**. Its settings are saved with the save and included in the full-save JSON export:

| Option | Choices | Default |
|---|---|---|
| Defense (p.27) | **Option 1:** Def and Sp.Def both = Vitality. **Option 2:** Def = Vitality, Sp.Def = Insight. | Option 1, the one the book lists first **(my call)** |
| Lethal damage (p.27, optional rule) | On / Off. When it's on, every HP box also has a Lethal damage counter. | Off **(my call)** |

## 1. Pokémon sheet

### Card
| # | Field | Source | Notes |
|---|---|---|---|
| 1 | Species | Dex | Links to its Dex entry. Changes only when the Pokémon evolves or changes form (§3). |
| 1 | Nickname | Input | Optional. Shown instead of the species when set. |
| 3 | Picture | Dex | The Book sprite, same as the Dex. |
| 25 | Type 1 / Type 2 | Dex | |
| 2 | Ability | Input | Picked from the species' Ability 1, Ability 2, Hidden and Event abilities. |
| 6 | Rank | Input | Starter → Champion. Allowed to go above the trainer's rank, but shows a warning that the Pokémon is now ranked past its trainer. |
| 19 | Nature | Input | Picked from the dataset's natures; shows its keywords (not its Confidence: Colton, 2026-12-12). |
| 7 | Held item | Input | Exactly one item, picked from the dataset's held items or typed as free text. |
| 8 | Status | Input | Any number of the conditions on p.88–89, since they stack: 1st/2nd/3rd Degree Burn, Poison, Badly Poisoned, Paralysis, Frozen Solid, Sleep, Confusion, Disable, Flinch, In Love. Shows "Healthy" when none are set, and "Fainted" when HP is 0. |
| 16 | Size | Dex | Height in m and ft. |
| 17 | Weight | Dex | kg and lb. |

### HP and Will
| # | Field | Source | Notes |
|---|---|---|---|
| 4 | Max HP | Derived | Base HP (Dex) + Vitality, +3 at Master/Champion (p.31). |
| 4 | Current HP | Input | A −/+ counter, 0 to max. |
| 4 | Lethal damage | Input | Only shown when the Lethal damage option is on. |
| 5 | Max Will | Derived | Insight + 3, +3 at Master/Champion. |
| 5 | Current Will | Input | A −/+ counter, 0 to max. |

### Attributes (14) and Social attributes (18)
| Field | Source | Notes |
|---|---|---|
| Strength, Dexterity, Vitality, Special, Insight | Dex start + Input | Each starts at the species' value and is capped at the species' max (Dex). A Champion may go 2 over the max (p.31). Points come from `RANK_TABLE.attributePoints`. |
| Tough, Cool, Beauty, Cute, Clever | Input | Each starts at 1, capped at 5. Points come from `RANK_TABLE.socialPoints`. |

### Skills (15)
| Group | Skills |
|---|---|
| Fight | Brawl, Channel, Clash, Evasion |
| Survival | Alert, Athletic, Nature, Stealth |
| Social | Charm, Etiquette, Intimidate, Perform |
| Extra | Custom skills: the player names them. |

Each skill goes from 0 up to `RANK_TABLE.skillLimit`, and the points to spend come from `RANK_TABLE.skillPoints`. Each skill has a roll button: you pick the attribute, and the dice drawer opens with attribute + skill. Master and Champion add +2 dice (p.31).

### Point budgets (attributes, social, skills)
The sheet shows "N points left" for each budget. Points can't be spent past the budget: the + button refuses, and a message says there aren't enough points left. This applies to trainers and to Pokémon **(my call: Colton's answer named trainers, and the same rule is used for Pokémon)**.

### Battle numbers (all Derived)
| # | Field | Formula |
|---|---|---|
| 9 | Initiative | Dexterity + Alert, +3 at Master/Champion. The roll button adds 1d6 (p.56). |
| 10 | Defense | Vitality, +3 at Master/Champion. |
| 10 | Special Defense | Vitality (Option 1) or Insight (Option 2), +3 at Master/Champion. |
| 11 | Evasion pool | Dexterity + Evasion. |
| 12 | Clash pool | Strength + Clash against physical moves, Special + Clash against special moves. |
| 26 | Weaknesses | From the type chart, which is the same as in the main Pokémon games. Lists the types that hit for Super Effective (+1 damage), Extremely Effective (+2), Not Very Effective (−1), Mostly Ineffective, and no damage (p.52–53). |

### Moves (13)
- Up to Insight + 3 moves (p.113). The sheet warns when there are more than that.
- Picked from the species' learnset up to its current rank, or from all moves (TMs, tutors, Over-Rank). Moves from outside the learnset get a small tag.
- Each move shows its Type, Category, Power, Accuracy pool, Damage pool and Effect, all from the dataset.

### Combat: action counter and move rolls
A Pokémon gets up to **5 actions per round**, and each Move or Maneuver can be used **once per round** (p.57).

- **Action counter.** The sheet shows "Actions: N / 5" and a **New round** button that sets it back to 0. The counter is saved with the Pokémon, so it survives a reload **(my call)**.
- **Tapping a move** uses one action:
  1. The counter goes up by 1.
  2. The move is greyed out until the counter is reset.
  3. The move's accuracy is rolled. Its pool is the move's attribute + skill. When the move gives a choice ("Dexterity/Strength"), the higher attribute is used, and the player can switch it. Successes needed = the action number: 1 for the 1st action, 2 for the 2nd, and so on up to 5 (p.57).
- **Damage.** If the accuracy roll succeeds, the damage pool is rolled next **(my call: a miss rolls no damage)**. Support moves roll accuracy only.
  - The pool is the move's attribute + Power.
  - +1 die for STAB, when the move's type matches one of the Pokémon's types (p.64).
  - +2 dice for a **Critical Hit**, added automatically. A Critical Hit is 3 or more successes over what was needed, or 2 or more for moves whose effect says "High Critical" (30 moves in the dataset) (p.65).
  - An optional **Foe's Def/Sp.Def** box subtracts from the pool, which never goes below 1 die (p.64).
- **Move tags.** Read from the move's dataset `Attributes` (Colton, 2026-12-11):
  - **Low Accuracy N:** N successes are removed from the accuracy roll before the hit is checked. The move's accuracy line and the roll result show "(−N Low Accuracy)".
  - **Always Crit:** every hit counts as a Critical Hit and gets the +2 damage dice, and the result says "Critical hit!". A miss is still a miss.
  - **Ignore Defenses:** the Foe's Def/Sp.Def box doesn't lower the damage pool.
  - **Never Miss:** not applied. The move rolls as usual, and both the move and the roll result show a "Never Miss" reminder.
- **Evasion and Clash** also each use one action and grey out until the next round, since they're Maneuvers (p.57). They aren't bound by the successes-needed chart (p.58): they try to match the attacker's successes, so their roll sets no requirement.
- When all 5 actions are used, every move, Evasion and Clash is greyed out until **New round**.

### Bond and training
| # | Field | Source | Notes |
|---|---|---|---|
| 20 | Happiness | Input | 0–5. Starts at 2 for a starter (p.45). |
| 21 | Loyalty | Input | 0–5. Starts at 2 for a starter. |
| 22 | Battle Bond level | Derived | 0–5, from Happiness and Loyalty (p.614–615); see "Battle Bond" below. |
| 23 | Training Points | Input | A plain counter that can't go below 0. The app only ever spends them through the Evolve button (§3). |
| 24 | Accessories & Contest Ribbons | Input | A list of names. |
| — | Notes | Input | Free text. |

### Battle Bond (p.614–615)
The level is the highest one whose minimums the Pokémon meets (Colton, 2026-12-11):

| Level | Happiness | Loyalty |
|---|---|---|
| 1 | 3 | 3 |
| 2 | 4 | 3 |
| 3 | 4 | 4 |
| 4 | 5 | 4 |
| 5 | 5 | 5 |

- **Only one party Pokémon can hold the highest level** (enforced). Take the highest level any party Pokémon reaches. One Pokémon holds it, and every other party Pokémon is capped one level below. The book's example: if Pikachu holds level 3, the rest can only reach levels 1 and 2. Several Pokémon may still have Happiness 5 and Loyalty 5.
- **Ties:** the player picks which Pokémon holds the top level (p.614). Until they pick, it's the first one in party order **(my call)**. The picker goes on the trainer sheet's team section (3b).
- **Boxed Pokémon:** the cap only applies to the party. A boxed Pokémon shows its own level, marked "in the box" **(my call)**.
- The level 1–4 effects are choices the player makes at the table, so the app only shows them. Level 5 gets a button (next item).
- **Battle Bond button (level 5).** At level 5, a "Battle Bond" button:
  - restores full HP and Will and clears all statuses;
  - reminds the player that the Pokémon stays conscious at 0 HP until the end of the Round.

  It works once per battle (p.614). A **New battle** button in the combat panel makes it available again, and also resets the action counter. The species doesn't change, except for Greninja (§3).

### Mystery Dungeon (collapsed section)
| Field | Source |
|---|---|
| Bag slots | Input (a list of items) |
| Instinct ability, Logic ability | Input (free text) |

## 2. Trainer sheet

### Trainer's card
| # | Field | Source | Notes |
|---|---|---|---|
| 1 | Picture | Input | An image file the player uploads, saved locally. |
| 2 | Character name | Input | |
| 3 | Player name | Input | |
| 6 | Rank | Input | Default Rookie. |
| 7 | Age | Input | Child, Teen, Adult, Senior. Default Teen. |
| 8 | Money | Input | Starts at 2,000. |
| 4 | Max HP | Derived | 4 + Vitality, +3 at Master/Champion. |
| 4 | Current HP (+ Lethal damage when that option is on) | Input | |
| 5 | Max Will | Derived | Insight + 3, +3 at Master/Champion. |
| 5 | Current Will | Input | |

### Attributes (9), Social (10), Skills (11)
- **Attributes:** Strength, Dexterity, Vitality, Insight. Each starts at 1, capped at 5 (+2 for a Champion). Points = age points (`AGE_TABLE`) + rank points (`RANK_TABLE`).
- **Social:** Tough, Cool, Beauty, Cute, Clever. Each starts at 1, capped at 5. Points = age + rank.
- **Skills,** from 0 up to the rank's skill limit, using the rank's skill points:

  | Group | Skills |
  |---|---|
  | Fight | Brawl, Throw, Weapons, Evasion |
  | Survival | Alert, Athletic, Nature, Stealth |
  | Social | Empathy, Etiquette, Intimidate, Perform |
  | Knowledge | Crafts, Lore, Medicine, Science |
  | Extra | Custom, named by the player |

  Roll buttons work the same as on the Pokémon sheet. The budgets can't be overspent (see §1).

### Character (12–14)
| # | Field | Source |
|---|---|---|
| 12 | Nature | Input (from the dataset) |
| 13 | ~~Concept~~ | Not on the sheet (Colton, 2026-12-12). |
| 14 | Achievements | Input: a checklist the player writes, with a done tick on each. |

### Backpack (15–17), badges (18) and key items
| # | Field | Notes |
|---|---|---|
| 15 | Big Pocket | Items that can't be used in battle. Dataset items or free text, with a quantity. |
| 16 | Potions Pocket | Potion, Super Potion and Hyper Potion counts, plus "units left" in the open one. Units per potion come from the dataset's `HealthRestored` (2, 4 and 14 today). |
| 17 | Small Pocket | Items usable in battle. Dataset items or free text, with a quantity. |
| 18 | Gym Badge Case | A list of badge names. |
| — | Key Items | A list of names for important items the trainer keeps, such as a bike or a fishing rod (Colton, 2026-12-12). Shown with the badges, in the "Badges and Key Items" panel. |
| — | Key Stone | Whether the trainer has one, and its Mega charges: 0–10, starting at 10 (p.622). A **Recharge** button sets it back to 10, since the stone recharges once a day **(my call: the player presses it)**. |

The book's League / Trainer's Licence isn't on the sheet: a trainer needs one, but it's never created or checked (Colton, 2026-12-12).

### Pokémon team
Shown live from the party (up to 6): picture, name, rank, held item and current HP. It isn't a copy, so changing a Pokémon updates the trainer sheet too.

## 3. Evolving and changing form

### The Evolve button
- **When it shows.** The button appears when the Pokémon has an evolution it can afford with its current Training Points.
- **Cost.** It depends on how the Pokémon evolves (p.112):

  | Evolution | Cost in Training Points |
  |---|---|
  | Level, Fast | 10 |
  | Level, Medium | 30 |
  | Level, Slow | 50 |
  | Level, with no speed in the dataset (12 today) | The player picks Fast, Medium or Slow before confirming. |
  | Stone, Trade, Stat, Item, Special | 0. The button is always available. |

- **Requirement warning.** Evolutions that need something besides Training Points show a warning saying what it is, both next to the button and in the confirm dialog. The text comes from the dataset, for example "Kirlia → Gallade needs a Dawn Stone", "Riolu → Lucario needs Loyalty 5", or "Slowpoke → Slowbro: Shellder Biting Tail". **Happiness, Loyalty and stone requirements lock the evolution** (Colton, 2026-12-14, replacing "a reminder only"): Happiness and Loyalty are checked against the Pokémon's own value, and a stone must be in the trainer's big or small pocket. A locked evolution is greyed out in the dialog with what's missing ("Needs Loyalty 5 (has 3)", "Needs a Fire Stone in the bag"). Evolving with a stone uses one up. Everything else (trades, held items, region, time of day, special text) stays a reminder. Design: `2026-12-14-evolution-requirements-design.md`.
- **Confirming.** A dialog names the evolution and the cost: "Evolve into Raichu? This spends 30 Training Points (you have 42)." Confirming spends exactly that much. When there's more than one evolution (Eevee), the player picks one first.
- **Regional forms with an evolution** (e.g. Galarian Ponyta → Galarian Rapidash) get the Evolve button too, since their own Dex record lists the evolution.
- **What carries over (my call).**
  - Kept: nickname, rank, nature, social attributes, skills, moves, Happiness and Loyalty, the remaining Training Points, held item, damage taken, statuses and notes.
  - Attributes: they switch to the new species' starting values, and the points the player spent stay on top. If the new species' max cuts a value down, the cut points go back into "points left".
  - Ability: kept if the new species has it. Otherwise the player picks a new one as part of confirming.

### Battle forms: a switch, not an evolution
Megas and battle forms have no Evolve button. They get a **switch** instead:
- **On:** the Pokémon uses that form's Dex record (stats, type, ability).
- **Off:** it goes back to its normal form.
- The build carries over the same way as when evolving. Points aren't redistributed (Colton, 2026-12-11).
- **The switch is locked until the Pokémon meets the form's requirement** (Colton, 2026-12-11). A locked switch says what's missing.

Each switch form, with what unlocks it and what turning it on does (Colton, 2026-12-11):

| Form | Unlocked when | Turning it on | HP, Will, status |
|---|---|---|---|
| Every Mega (48) | It's holding its Mega Stone (from the dataset), **and** the trainer has a Key Stone with at least 1 charge. **Rayquaza** instead needs to know Dragon Ascent, plus the Key Stone. | Spends 1 Key Stone charge and 1 of the Pokémon's Will. | Kept separately for the Mega form, which starts full with no statuses. Switching back returns to the normal form's own HP, Will and statuses. |
| Primal Groudon, Primal Kyogre | Always (the orbs aren't in the dataset). | Spends nothing. | Separate, as for Megas. |
| Ultra Burst Necrozma | Dusk Mane or Dawn Wings Necrozma holding Ultranecrozium Z. Switching off goes back to Dusk Mane or Dawn Wings. | Spends nothing. | Separate, as for Megas. |
| Battle Bond Greninja | Battle Bond level 5 (after the party cap). | Restores full HP and Will and clears statuses. This counts as its once-per-battle Battle Bond use **(my call)**. | One shared set: the heal stays when it switches back. |
| Crowned Zacian, Crowned Zamazenta | Always (the Rusted Sword and Shield aren't in the dataset). | Spends nothing. | Shared with the normal form. |

- **Staying Mega.** While a Pokémon is Mega Evolved, its **New round** button asks "Spend 1 Mega charge to stay Mega?" (p.622). Yes spends a charge and no Will. No, or having no charges left, turns the switch off.
- **Dataset fixes the app applies.** These go in a fix list like `BOOK_SPRITE_FIXES`, and each entry is removed once the dataset is fixed upstream:
  - Latios's Mega uses **Latiosite**; the dataset says Latiasite.
  - Ultra Burst comes from Dusk Mane and Dawn Wings; the dataset links it from plain Necrozma.
  - Kirlia → Gardevoir is a **Medium** Level evolution (30 Training Points); the dataset gives it Gallade's Dawn Stone (Colton, 2026-12-14).

### Change Form button
Pokémon that can easily change form get a **Change Form** button. It lists every other form in the Pokémon's group, both ways, including the base form: Heat Rotom can become Wash Rotom or plain Rotom, and Zygarde 50% can become 10%, 100% or Cell. The new form stays until it's changed again. It costs nothing.

**Each form keeps its own build** (Colton, 2026-12-11):
- **Kept per form:** the attribute points (Strength, Dexterity, Vitality, Special, Insight) and the ability.
- **Shared by every form:** social attributes, skills, extra skills and everything else.
- Changing form remembers the current form's points and ability. A form the Pokémon has been in before gets its own points and ability back exactly, so Aegislash Shield → Blade → Shield, or Palafin Zero → Hero → Zero, loses nothing. Its ability comes back without asking, unless the form no longer has it.
- The first time it changes into a form, the build carries over the same way as when evolving: the points are cut to the new form's limits, and the player picks an ability if the new form lacks the current one.
- Evolving is unchanged: it carries the build over and cuts it to the new species' limits.

These groups get the button (Colton, 2026-12-11):
- Rotom
- Deoxys
- Ogerpon (masks)
- Tornadus, Thundurus, Landorus, Enamorus (Therian)
- Giratina (Origin)
- Shaymin (Sky)
- Hoopa (Unbound)
- Keldeo (Resolute)
- Kyurem (Black, White)
- Necrozma (Dusk Mane, Dawn Wings)
- Zygarde (Cell, 10%, 50%, 100%)
- Forms that an ability or a move triggers in battle. The player keeps track of when the ability or move applies:
  - Aegislash (Blade)
  - Darmanitan Zen, both regular and Galarian
  - Minior (Core)
  - Wishiwashi (Swarm)
  - Eiscue (No Ice)
  - Palafin (Hero)
  - Meloetta (Pirouette)
  - Terapagos (Terastal, Stellar)
- Eternatus (Eternamax), treated like a Gigantamax form

### Adding to the Box
The Dex's "Add to Box" button is hidden on switch-only forms: Megas, Primal Groudon and Kyogre, Crowned Zacian and Zamazenta, Battle Bond Greninja and Ultra Burst Necrozma. Players reach those forms through the switch (Colton, 2026-12-11).

### Standalone Pokémon
These forms are treated as separate Pokémon, with no form button. You add the one you want from the Dex:
- Oricorio's four styles
- Origin Dialga and Origin Palkia
- Calyrex's Ice Rider and Shadow Rider

### Forms the dataset adds later
A form or evolution that isn't on any list above gets no button until Colton places it. Questions about forms or evolutions always go to Colton.

## 4. New `src/rules/` values
These are the values from the corebook that aren't in `src/rules/` yet:
- Happiness and Loyalty range 0–5 (p.28).
- `HIGH_RANK_BONUS.derivedStatBonus` also applies to Initiative and Def/Sp.Def. The constant exists already; this phase uses it in more places.
- Initiative roll: +1 die (p.56).
- 5 actions per round; the Nth action needs N successes (p.57).
- STAB +1 damage die; the minimum damage pool of 1 die; Critical Hits at +3 successes (+2 for High-Critical) adding 2 dice (p.64–65).
- Type effectiveness: +1, +2 and −1 damage (p.52), and the type chart (p.53).
- Status conditions list (p.88–89).
- Evolution costs: Fast 10, Medium 30, Slow 50; other evolution methods 0 (p.112, and Colton's decision).
- Defense options 1 and 2 (p.27).
- Party size 6; 3 boxes of 30 slots, with no way to add boxes for now.
- One held item (p.130).
- Battle Bond level minimums (the table in §1); one Battle Bond use per battle (p.614).
- Key Stone: 10 charges. Mega Evolving costs 1 charge and 1 Will; staying Mega costs 1 charge per round (p.622).

## 5. Left out on purpose
- Gender and shiny (Colton, 2026-12-11).
- Spending Training Points on anything other than evolving.

## 6. Still open
Nothing. Colton approved the field list on 2026-12-11, with the changes above.

## 7. Plan split
Phase 3 is built as four plans, each one usable when it lands:
1. **3a: Pokémon sheet.** Local storage, the Options page, the Pokémon sheet with all its derived values, the combat panel (action counter, move rolls, New round and New battle), Evolve, Change Form, and "Add to Box" from the Dex. It also includes a simple list of your Pokémon.
2. **3b: Trainer sheet.** Built as two plans (Colton, 2026-12-12): **3b-1** is the trainer sheet with the Key Stone and the live team; **3b-2** is the battle-form switches, "Stay Mega?", the party Battle Bond cap and holder picker, and the "ranked past its trainer" warning. Both are built (3b-2 on 2026-12-14; its design is `2026-12-13-phase-3b2-battle-forms-design.md`). The full trainer sheet, heading the Box screen, with the team shown live. It also covers the Key Stone, the Battle Bond holder picker, and everything that depends on them: the Mega and Primal switches, and the party Battle Bond cap. Those need the trainer and the party, so they wait for 3b **(my call)**. All on/off battle-form switches (Mega, Primal, Ultra Burst, Battle Bond Greninja, Crown) are in 3b; Phase 3a has Evolve and Change Form only, and the "Add to Box" button is hidden on switch-only forms.
3. **3c: Box screen.** Party and 3 boxes of 30, drag and drop (tap to move on phones), box names, the All Boxes view, search. Built on 2026-12-14; its design is `2026-12-14-phase-3c-box-screen-design.md` (a tap selects, then a tap on a slot moves it there).
4. **3d: Export/import and safety.** `.json` export/import in three shapes (Options go with the full save), duplicate handling, the storage persist request and backup reminders. Built on 2026-12-16; its design is `2026-12-16-phase-3d-export-import-design.md`.
