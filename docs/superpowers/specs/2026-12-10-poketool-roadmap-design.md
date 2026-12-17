# PokéTool — Design & Roadmap

*2026-12-10*

## 1. Intent

PokéTool is a web app for one small group that plays **Pokérole v3.0**. At the table it replaces flipping through the corebook and keeping paper Pokémon sheets. It has three jobs:

- **Pokédex**: look up any Pokémon, move or ability quickly.
- **Player tools**: create your trainer, keep track of your party and PC, and roll dice.
- **GM tools**: generate random Pokémon for encounters, and roll dice.

It should look and feel like **using a Pokédex device**. The theme is a core requirement and matters as much as any feature.

Requirements come from [README.md](../../../README.md). Rules data comes from the Pokerole-Data dataset (v3.0).

### Success looks like
- During a session, a player finds any Pokémon/move/ability in a few seconds, on a phone or a laptop.
- Players stop needing paper sheets for their Pokémon.
- The GM can generate a rules-correct wild Pokémon at a chosen rank in one click.
- Fixes to the community dataset show up in the tool without anyone touching it.

### Goals
- Everything in the README's Pokédex, Player Tools and GM Tools sections.
- Dice roller available to **both** players and the GM, from anywhere in the app.
- Players can create and export their **trainer** (corebook p.42–43) as well as their Pokémon. Colton added this on 2026-12-10; it goes beyond the README.
- Party and PC on **one screen**: party list on the left, box grid on the right, box switching, "All Boxes" and search (see the reference screenshot from the group, modeled on the console games' box screen).
- Works well on phones (players at the table) as well as desktop.

### Non-goals (for now)
- **Accounts, logins, servers, syncing between devices.** Each player's data lives in their own browser. Backups and moving between devices use export/import. Accounts come back on the table only after group feedback (Phase 6).
- Running battles: initiative tracking, automatic damage, turn order.
- Pokérole v2.0 data.

### Anti-goals (failures even if it "works")
- Feels like a generic database site instead of a Pokédex.
- Shows rules that don't match the group's understanding of the book, e.g. a generator that produces illegal stat spreads.
- A player loses their PC without warning.
- Needs manual upkeep to stay in sync with the dataset.

## 2. Constraints

- **Rules source.** The corebook PDF is **not** committed; it's 182 MB, past GitHub's 100 MB limit. Any rule not in the dataset or README is **confirmed with Colton** before it is coded. Rank tables and formulas may be transcribed from the PDF; Colton checks the numbers.
- **No magic numbers in rules (Colton's requirement).**
  - Every rule value is a **named variable** defined once in `src/rules/`. Examples: skill points per rank (`Standard = 14`), skill limit per rank, attribute points per rank, the Will bonus (+3), the success threshold (4+), the critical-failure margin (3).
  - Every function that needs a value imports it from there. Changing one variable changes the behavior everywhere.
  - Each value has a comment citing its corebook page.
  - Values that belong together are grouped into one readable table, e.g. a per-rank table with attribute points, social points, skill points and skill limit. Colton should be able to edit this file without reading any other code.
  - A lint rule or test makes sure rule code contains no numeric literals outside `src/rules/`.
- **Dataset.** `Pokerole-Data` (https://github.com/Pokerole-Software-Development/Pokerole-Data), v3.0 folder only:
  - 1,200 Pokédex entries (1,017 base + forms, megas and regional variants)
  - 892 moves, 305 abilities, 236 items, 25 natures
  - Sprites in BookSprites (68 MB), BoxSprites (3.5 MB), HomeSprites (146 MB) and ItemSprites
  - The schema is in `Pokerole-Data/DDL.md`.
- **Known data quirks the build must handle:**
  - Learnsets reference 3 moves with no move file: `FIre Blast` (typo), `Strength`, `Any Move`.
  - Some DexIDs don't match the documented pattern (`M1`, `M2`, `PA`, `GF1`…).
  - Evolution `Speed` exists only on `Kind: "Level"` entries and can be `Unknown`.
  - Fields that are allowed to be empty use the empty string `""`, not `null`.
- **Hosting.** Free, static, no server: GitHub Pages from `ItsThymeTime/Pok-Tool`.
  - The repo appears to be **private**. Pages on a private repo needs a paid GitHub plan; see §8 Q5.
  - **Decided:** Colton will make the repo public and turn on Pages once the tool is ready to use. Until then the deploy workflow exists but isn't switched on, and development uses the local dev/preview server.
  - The nightly data-update workflow runs fine on a private repo.
- **Copyright.** This is a non-commercial fan tool, the same as the dataset. Credit the dataset and the Pokérole Project in an About page. Don't bundle the corebook.

## 3. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | **Static site. A nightly job updates the dataset submodule, rebuilds and redeploys.** A build script compiles the JSON into compact indexes. | Fast, free, works offline, and checks the data at build time. Dataset changes show up within about a day. Doesn't block adding accounts later. |
| B | Static site that fetches the dataset from GitHub at runtime | Always current. But it pulls about 2,600 files per visit, hits GitHub's unauthenticated rate limits, and a bad upstream commit breaks the site with nothing to catch it. |
| C | Server app + database from day one | Ready for accounts immediately. But it adds hosting cost and upkeep that isn't needed until the group asks for accounts. |

Colton picked **A** on 2026-12-10.

## 4. Decided architecture

- **Stack:** React + TypeScript + Vite (builder's call, approved with approach A). Picked for its ecosystem, e.g. drag-and-drop for the box grid.
- **Routing:** hash-based or with a Pages-safe 404 fallback, because GitHub Pages has no server-side rewrites.
- **Dataset link:** `Pokerole-Data` becomes a **git submodule** of this repo, replacing the untracked clone currently in the working tree.
- **Data build step** (`scripts/build-data.ts`, runs before `vite build`):
  1. Read `Pokerole-Data/v3.0/{Pokedex,Moves,Abilities,Items,Natures}`.
  2. **Validate** against TypeScript types/schemas. Fail the build on structural breakage. Warn, but keep going, on known dangling references (the quirks above).
  3. Emit compact JSON into `public/data/` (or as imported modules):
     - a light search index (name, number, types, rank, sprite)
     - per-Pokémon detail
     - moves, abilities, items, natures
     - **reverse indexes**: move → Pokémon (with the rank each learns it at) and ability → Pokémon (marking which slot: 1, 2, hidden or event)
     - **evolution families**, built by following `To`/`From` links into full chains
  4. Record the dataset's commit SHA in the build output, shown in the About page.
- **Sprites:** loaded from GitHub raw URLs **pinned to the submodule's commit SHA**, so images always match the data version. **Book sprites everywhere**, including party/PC slots (decided by Colton at the Phase 0 mockup review, 2026-12-10; Box sprites are missing for 168 Pokémon). Not copied into the deploy.
- **Auto-update:** two GitHub Actions workflows.
  - `deploy.yml`: on push to `main`, build and deploy to Pages.
  - `update-data.yml`: nightly cron, also runnable by hand. It updates the submodule to the latest upstream; if anything changed, runs the build including validation, and commits and pushes only if the build passes. That push then triggers the deploy.
  - If upstream breaks the schema, the live site stays on the last good data and the workflow fails visibly.
- **Player storage:** IndexedDB (via a small wrapper such as `idb-keyval` or Dexie), with a **schema version number** on everything stored. Request `navigator.storage.persist()`. A "last exported" date is shown, with a gentle reminder when it gets stale.
- **Export/import format:** `.json` files (decided, matching what other community tools import), versioned (`{ "format": "poketool", "version": 1, ... }`).
  - Species, moves, abilities, items and natures are stored by **both** their dataset `_id` and display `Name`. That way other tools built on the same dataset can map our files easily.
  - Converters for specific other tools' formats can be added later if the group asks. It comes in two shapes: a single Pokémon, or a full save (party + all boxes). Import checks the version and runs migrations.
- **Offline:** installable PWA with cached data and the app shell. Useful at tables with bad Wi-Fi.

## 5. Look & feel: "it's a Pokédex"

Direction (Phase 0 produces mockups for Colton to approve before feature work):
- **The app frame is the device.** A red shell with the big blue lens and status lights in the header. Content sits inside a recessed "screen" panel. Nav reads like device buttons: Dex · Box · Dice · GM.
- **Pokédex entries** read like a scan result: sprite in a viewing window, number and name plate, type badges in the standard type colors, "Dex category" subtitle, flavor text in a screen-style font.
- **Box screen** follows the reference screenshot: party column on the left (sprite, nickname, rank badge instead of "Lv.", gender), box grid on the right with ◀ Box N ▶ navigation, an All Boxes overview and search.
- **Dice roller** is a slide-up drawer, like a device sub-screen, that opens over any page.
- An original design inspired by the Pokédex. No ripped official UI assets.

## 6. Roadmap

Each phase ends in something deployed and usable. The phases are ordered so the group can start using the tool after Phase 2.

### Phase 0 — Foundation
- Repo housekeeping:
  - add `Pokerole-Data` as a submodule
  - `.gitignore` the corebook PDF
  - add `CLAUDE.md`
- Scaffold Vite + React + TS with lint, format and Vitest.
- Data build script with validation, indexes and reverse indexes. Unit tests on the indexes and evolution-chain builder, including the known quirks.
- `src/rules/` skeleton with the rank table and formulas transcribed from the corebook. Colton checks the numbers.
- `deploy.yml` (ready, switched on when the repo goes public) and `update-data.yml` (active).
- **Theme:** mockups of the device shell, a Pokédex entry and the box screen → Colton approves → design tokens (type colors, fonts, shell components).
- **Exit:** the empty Pokédex shell runs locally, the nightly data update is working, and the rules file is checked.

### Phase 1 — Pokédex (README §PokéDex)
- Pokémon search: by name or number, fuzzy and instant; filter by type, recommended rank, legendary, and "good starter".
- Entry page:
  - name and number, Book sprite, type(s), DexCategory, height/weight, flavor text
  - base attributes with maxima, Base HP, suggested rank
  - abilities (with effect text on tap)
  - learnset grouped by rank (Starter → Master), each move linking to its page
  - full evolution line showing method and **evolution speed**
  - forms, megas and regional variants linked as alternates
- Move page: type, category, power, accuracy/damage pools, target, effect, plus **every Pokémon that learns it and at what rank** (README §PokéDex 3).
- Ability page: effect and description, plus **every Pokémon with it**, marked hidden/event where relevant (README §PokéDex 4).
- Move and ability search pages.
- **Exit:** the group can use the Dex at the table instead of the book.

### Phase 2 — Dice roller (players and GM)
- Global drawer, reachable from every screen.
- Roll an N-d6 pool. Successes are 4–6. Optionally set a required number of successes; the result shows success/failure, and **critical failure** when 3 or more short.
- **Accuracy penalty** (e.g. "Low Accuracy -1"): remove N successes after the roll, before checking the requirement (decided by Colton, 2026-12-11).
- **Chance Dice mode**: roll N dice; the effect triggers if any die shows a 6 (decided by Colton, 2026-12-11).
- Quick pool buttons, a roll history for the session, and dice animation (respecting reduced-motion).
- Hook point for Phase 3: tapping an attribute + skill on a sheet opens the roller with that pool pre-filled.
- **Exit:** nobody at the table needs physical dice.

### Phase 3 — Trainer, Party & PC ("Box" screen; README §Player Tools 1–3, plus the trainer sheet)
- **Pokémon sheet** data model and editor covering the **complete Pokémon character sheet from the corebook, with nothing left out** (decided).
  - Builder transcribes every field on the book's sheet (p.44–45) and the related rules: identity, rank, nature, ability, attributes, social attributes, skills, moves, held item, HP/Will (current and max), status, Def/Sp.Def, initiative, evasion, clash, happiness, loyalty, training-related tracking, notes, and so on.
  - Colton reviews the field list before the editor is built.
  - Includes the sheet's lesser-used boxes: battle bond, training points, accessories, type weaknesses, size and weight. The Mystery Dungeon-only fields (bag slots, Instinct/Logic abilities) sit in a collapsed section.
  - Derived values are computed from `src/rules/`, never typed in by hand.
- **Trainer sheet** (corebook p.42–43; decided). Creation and editing of the full sheet:
  - trainer's card: picture, character name, player name, age, rank, money (default from rules), HP (rules base + Vitality), Will
  - attributes and social attributes, with points from **age group + rank**
  - trainer skills (Fight / Survival / Social / Knowledge / Extra), with points and limits from rank
  - nature, achievements checklist
  - backpack: Big Pocket, Potions Pocket (count + units left), Small Pocket. Items link to the dataset.
  - gym badge case and key items (a bike, a fishing rod…)
  - Pokémon team, shown live from the party, not a separate copy
  
  All starting values and age/rank point budgets are named variables in `src/rules/`. One trainer per save; the trainer card heads the Box screen.
- **Add a Pokémon** from any Pokédex entry ("Add to Box"), pre-filled from species data at the chosen rank.
- **Box screen**:
  - party of up to 6, plus boxes; slots per box to be confirmed, default 30 (6×5) like the screenshot
  - drag/drop between party and boxes, with tap-to-move on mobile
  - box naming, All Boxes overview, search across party + PC
- Tap a Pokémon → full sheet view with roll buttons wired to Phase 2.
- **Tap a move on a sheet → roll its accuracy pool and its damage pool** (requested by Colton, 2026-12-11; held for this phase).
- **Export/import** as `.json` file download/upload, in three shapes:
  - one Pokémon
  - the trainer on their own
  - the full save: trainer + party + all boxes

  Import handles duplicates (as a copy, or replacing the existing one).
- Storage durability: persist request, backup reminders.
- **Exit:** players keep their trainer, party and PC in the tool and can move them to another device via export/import.

### Phase 4 — GM tools: random Pokémon (README §GM Tools)
- **One generator screen with two optional inputs, Pokémon and Rank** (decided). Leaving an input blank means "random". The mode follows from what the GM fills in:

  | Pokémon | Rank | Result |
  |---|---|---|
  | chosen | chosen | Stats for that Pokémon at that rank |
  | blank | chosen | Random Pokémon at that rank |
  | blank | blank | Random Pokémon at a random rank |
  | chosen | blank | That Pokémon at a random rank (follows from the same rule) |

  The screen shows which mode is active, e.g. "Random Pokémon · Rookie".
- **Rules for random picks** (decided by Colton 2026-12-10). Every number below is a named variable in `src/rules/`.
  - **Megas are never picked at random.** The GM can still choose one by name.
  - **Each species has a set of ranks it can be randomly generated at, each with its own odds.** Rank order: Starter, Rookie, Standard, Advanced, Expert, Ace, Master, Champion.
    - **Every species, Legendaries included** (Colton, 2026-12-16; this replaces the separate Legendary rule): **one rank below to one rank above** their suggested rank (`STANDARD_RANK_SPREAD = 1`), weighted toward the suggested rank (`SUGGESTED_RANK_WEIGHT = 60%`, `ADJACENT_RANK_WEIGHT = 20%` each side). Example: a Standard-rank species is Rookie 20% · Standard 60% · Advanced 20%, and Mewtwo (Ace) is Expert 20% · Ace 60% · Master 20%.
    - *Edge case (decided):* when the suggested rank is Starter or Champion, there's no rank on one side. The missing side's weight **goes to the suggested rank**: Starter 80% · Rookie 20%; Master 20% · Champion 80%.
  - *Random Pokémon at a chosen rank:* every non-Mega species whose rank set includes the chosen rank can appear. Regional variants and other non-Mega forms count.
    - **Weighted toward species whose suggested rank is the chosen rank** (decided). Each species' chance of being picked is proportional to its own odds of having that rank, using the same weight variables as above.
    - So for "random Rookie" (counted from the current dataset), a suggested-Rookie species has weight 60 and a suggested-Standard one has 20. Suggested-Starter species also have 20, because Rookie is their rank above.
    - The result is roughly 69% suggested-Rookie, 21% suggested-Standard and 10% suggested-Starter, against about 42% / 38% / 19% if every species had an equal chance.
  - *Chosen Pokémon, random rank:* roll that species' rank using the odds above.
  - **Never picked at random** (Colton, 2026-12-16), though the GM can choose them by name: Megas; Primal Groudon and Kyogre, Ultra Burst Necrozma, Crowned Zacian and Zamazenta, Battle Bond Greninja; the Egg entry; and the forms that appear mid-battle (Blade Aegislash, Zen Darmanitan in both kinds, Core Minior, Swarm Wishiwashi, No Ice Eiscue, Hero Palafin, Pirouette Meloetta, Terastal and Stellar Terapagos, Eternamax Eternatus). The list is `GENERATOR_EXCLUDED_IDS`.
  - *Everything random:* pick the species first (every allowed species equally likely), then roll its rank using the odds above (decided).
  - *Chosen Pokémon and chosen rank:* always allowed, even outside the species' usual ranks, and Megas can be chosen this way (decided). **The rolled stats still follow that rank's rules.** For example, an Advanced Pokémon never gets more skill points per skill than the Advanced skill limit allows.
- Output: the same complete sheet as Phase 3, **rules-legal** for the rank, with every number drawn from `src/rules/`. Design: `2026-12-16-phase-4-generator-design.md`.
  - **Two stat modes** (Colton, 2026-12-16), Random (the default) and Optimized. Both set the attributes, skills and moves. Random spreads every point at random. Optimized picks moves that make sense together first (a Physical or Special lean, its own types first, at most a third support moves), then gives the attribute, skill and social points to what those moves roll.
  - Moves: as many as it can know, from its rank or lower, with at least one damaging move if it has one. Nature at random; ability from Ability 1 and 2 only. **Happiness 2, Loyalty 1**, a newly caught Pokémon (p.103).
  - **The GM can edit the result** in the full sheet before sending it on (Evolve, the Battle form row and Release are hidden). It's held in memory and lost on reload.
- Actions: re-roll, export (same format as Phase 3), send to own Box, copy as text. **A Mega sent to the Box arrives as its normal form**; exported, it stays a Mega.
- **One Pokémon at a time** (Colton, 2026-12-16). Generating several for an encounter is left for later.
- **Exit:** the GM can stat a wild Pokémon in seconds.

### Phase 5 — Polish & group feedback
- Installable PWA and offline mode.
- Accessibility pass: keyboard navigation, contrast inside the themed screen, screen-reader labels.
- Performance pass on low-end phones.
- About page: dataset credit and version, Pokérole credit.
- **Ask the group:** do they want accounts/sync? Anything missing?

### Phase 6 — Stretch & follow-ups
- **Homebrew Pokémon & held items** (README stretch goal).
  - Authored in-app, using the same schema as the dataset, stored locally and shared via export/import.
  - Shown in the Dex with a "Homebrew" badge and toggled on/off.
  - Note that the dataset already has a `Homebrew/` folder (items) that may be worth surfacing.
- **Accounts/sync**, only if the group wants them after Phase 5. Most likely an added hosted backend (e.g. Supabase) behind the existing storage layer. Phase 3 should keep storage behind one interface so this is a swap, not a rewrite.

## 7. Left to the builder
- Search library (e.g. Fuse.js or MiniSearch), state management, drag-and-drop library, IndexedDB wrapper.
- Exact visual design within §5, subject to the Phase 0 mockup approval.
- How to show the 3 dangling learnset moves. Suggested: show the name without a link, and log a build warning.
- Test strategy details. Minimum bar:
  - unit tests for the data build and all of `src/rules/`
  - a smoke test that the built site loads a Pokédex entry

## 8. Decisions log & open questions

**Decided by Colton (2026-12-10):**
1. Rank rules may be transcribed from the corebook, with no magic numbers. Every value is one named variable in `src/rules/` (§2).
2. Party Pokémon track the full character sheet, with nothing left out (Phase 3).
3. One generator screen. The mode depends on which of Pokémon/Rank the GM fills in (Phase 4).
4. Export/import as `.json` (§4).
5. Hosted on GitHub Pages. Runs locally until the repo goes public (§2).
6. Players can create and export a trainer sheet, p.42–43 (Phase 3).
7. Random generation (Phase 4):
   - no random Megas, though they can be chosen by name
   - ~~Legendaries: one rank below their suggested rank and up, equal odds~~ (replaced 2026-12-16: Legendaries use the same rule as other species)
   - other species: one rank either side of their suggested rank, 60/20/20; at Starter/Champion the missing 20% goes to the suggested rank (80/20)
   - fully random picks the species first
   - choosing both the Pokémon and the rank skips the species' usual ranks, but stats always follow that rank's rules
   - random Pokémon at a chosen rank is weighted toward species suggested at that rank

**Decided by Colton (2026-12-11):**
8. Dice (Phase 2): Chance Dice trigger on any 6; an accuracy penalty removes N successes before the requirement is checked.
9. Sheets (Phase 3): tapping a move rolls its accuracy and damage pools.
10. Phase 3 field list approved with changes; the full list is in `2026-12-11-phase-3-sheet-fields.md`. In short:
   - An Options page holds the Defense option (p.27) and a Lethal damage toggle. Options are saved in the JSON export.
   - Combat: 5 actions per round. A used move greys out until the action counter is reset. Successes needed follow the action count, and a Critical Hit adds its 2 dice automatically.
   - An Evolve button, shown only when the Pokémon can afford it, confirms the cost first. Fast 10, Medium 30, Slow 50; non-Level evolutions are free. Training Points are never spent any other way.
   - Evolutions that need something besides Training Points warn what it is (e.g. Dawn Stone, Loyalty 5), without blocking.
   - Megas and battle forms get an on/off switch. Pokémon that change form easily (Rotom, Deoxys…) get a Change Form button that can move between any of their forms. Some forms are standalone Pokémon with no button: Oricorio, Origin Dialga and Palkia, Calyrex's riders.
   - The full form lists are in the field-list doc. Form and evolution questions always go to Colton.
   - Each switch is locked until its requirement is met, e.g. holding the Mega Stone plus a charged Key Stone. Mega Evolving spends 1 Key Stone charge and 1 of the Pokémon's Will, and each new round asks to spend a charge to stay Mega. Megas, Primals and Ultra Burst track their own HP, Will and status.
   - Battle Bond is a level from 1 to 5, worked out from Happiness and Loyalty. Only one party Pokémon may hold the top level. At level 5, a once-per-battle button restores full HP, Will and statuses.
   - Forms triggered by an ability in battle, and Eternamax, use Change Form.
   - A Pokémon may out-rank its trainer, with a warning. Point budgets can't be overspent, and Training Points can't go negative.
   - The type chart is the main games' chart. 3 boxes × 30 slots, with no way to add boxes. One held item. No gender or shiny.

**Decided by Colton (2026-12-16), Phase 4:**
11. Every species, Legendaries included, uses one rank either side of its suggested rank at 20 / 60 / 20.
12. Two stat modes, Random and Optimized; Optimized picks the moves first and fits the stats to them. Its meaning of "moves that make sense together" was confirmed on 2026-12-17.
13. Happiness 2 and Loyalty 1 for a generated Pokémon (p.103). Ability from Ability 1 and 2 only.
14. Never picked at random: Megas, the switch forms, the Egg and the mid-battle forms (listed in Phase 4).
15. The GM can edit the result before sending it to the Box. A Mega sent to the Box arrives as its normal form.
16. One Pokémon at a time.

**Decided by Colton (2026-12-17), Phase 4:**
17. A random rank never lands where the Pokémon learns no moves. A lower rank with none gives its 20% to the suggested rank (123 species, mostly Legendaries, learn nothing below it), and Zygarde 10% (suggested Ace, every move at Master) always rolls Master. A rank the GM chooses is still allowed.
18. Switch forms (Primal, Crowned, Battle Bond, Ultra Burst) sent to the Box arrive as their normal form, like Megas. Ultra Burst asks whether to send Dusk Mane or Dawn Wings.

**Decided by Colton (2026-12-17), Phase 5 polish:**
19. Phase 3d's backup calls stand: the reminder 14 days after the first change that isn't backed up, Later for 7 days, only a full export counts as a backup, no legality check on import, and a trainer picture that isn't image data is dropped. The group plays about once a week.
20. A save that can't be opened gets "Replace with a backup file" on its error screen: a full save export, after a confirmation.
21. Options ends with an About section: the dataset credit and version, and the Pokémon copyright line.
22. The GM screen has no Re-roll button: Generate makes another. A generated Greninja needs no Battle Bond button there; the GM sets its Battle Bond and uses the button once it's in the Box.

**Still open:** nothing blocking.
