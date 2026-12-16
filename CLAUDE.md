# PokéTool — notes for Claude

A Pokédex-themed web app for one group playing **Pokérole v3.0**. The roadmap and design are in `docs/superpowers/specs/2026-12-10-poketool-roadmap-design.md`, and phase plans are in `docs/superpowers/plans/`.

## Commands
- `npm run dev`: dev server
- `npm run build:data`: rebuild `public/data/` from the dataset
- `npm run build`: build:data, then type-check, then Vite build to `dist/`
- `npm run preview`: serve `dist/` at `http://localhost:4173/Pok-Tool/`
- `npm test`: Vitest (includes an integration test against the real dataset)
- `npm run lint`, `npm run format`

## Layout
- `Pokerole-Data/`: **git submodule** (community dataset). Read only `v3.0/`. Never edit it.
- `scripts/`: Node build scripts. `scripts/data/` holds schemas, loader and index builders.
- `public/data/`: **generated** by `build:data`, gitignored.
- `src/rules/`: **every game rule value**, as named constants with corebook page comments.
- `src/game/`: game logic (sheet math, generator). ESLint forbids numeric literals here except 0, 1 and -1. `dice.ts` rolls and scores dice: success pools with an optional requirement and an accuracy penalty, and Chance Dice.
- `src/dice/`: the dice drawer (Phase 2). Both the Roll dice tab and the Dice device button open it; there's no `/dice` page. `DiceProvider` sits in the device shell above the routes, so the drawer and the session history (in memory, lost on reload) survive navigation. Other screens open the roller set up for a roll with `useDice().open({ pool, required, label })`: that's the hook for Phase 3's sheets. The control limits in `limits.ts` (quick pools, caps, history length) are UI choices, not rules.
- `src/data/`: types shared by the data build and the app, `normalize.ts` (name matching, used by both), and `client.ts`, which fetches `public/data/` files with one cached promise each. Screens read those with React `use()`. A failed fetch stays cached until `clearDataCache()` runs (the Retry button), so re-renders don't refetch in a loop.
- `src/dex/`: the Pokédex (Phase 1). It holds the search/filter and evolution-layout logic as pure functions, the screens under `screens/`, and shared pieces under `components/`. All Dex routes live under `#/dex`, and search/filter state is kept in URL params.
- `src/save/`: the save (Phase 3a). One IndexedDB document holds everything (db `poketool`, store `save`, key `current`), validated by a zod schema (`types.ts`). `SaveProvider` loads it and exposes `useSave()`. Tests use the in-memory store, reset after each test. `seedSave()` / `readSave()` in `src/test/save.ts` are test helpers; `readSave` throws until a save exists, so call it inside `waitFor`. A save that can't be opened throws a `SaveLoadError`, which `DataBoundary` shows with its own message: a storage failure offers Retry (it drops the failed session and loads again), while a save that fails validation gets no Retry and is never overwritten. A failed write shows the `SaveErrorBanner` (`src/shell/`). Each successful write is announced on the `poketool-save` BroadcastChannel (`saveChannel.ts`); a tab that hears another tab's write shows a Reload banner and stops writing. `src/test/setup.ts` stubs `BroadcastChannel` as undefined (Node has a real one), so tests that need it stub a fake. `updatePokemonWithTrainer(uid, change)` changes a Pokémon and the trainer in one write (a Mega spends a Key Stone charge); a null result writes nothing.
- `src/sheet/`: the Pokémon sheet (card, vitals, build, battle numbers, moves with the action counter and one-tap move rolls, bond, Evolve and Change Form). `useSheet.ts` holds the sheet state; derived numbers come from `src/game/`. `Stepper`, `BudgetBlock`, `AddRow`, `SkillRoll` and `itemText.ts` are shared with the trainer sheet, and so is `src/game/budget.ts` (budgets, the −/+ refusal rule, `ChangeResult<T>`). `SheetView` also carries the save's `trainer`, the Pokémon's `bond` standing (`derived.battleBond` is the party-capped level) and `updateWithTrainer`.
- Battle forms (Phase 3b-2): Megas, Primal, Ultra Burst, Battle Bond Greninja and Crown switch on and off in the Combat panel's "Battle form" row (`src/sheet/BattleForms.tsx`). While one is on, the sheet's `speciesId` _is_ the form, and `battleForm` remembers the original's species, points and ability, plus its HP, Will and statuses for Mega, Primal and Ultra Burst. The logic (options, locks, on/off, Stay Mega, New battle) is in `src/game/battleForms.ts`. Evolve and Change Form are hidden while a form is on. New round on a Mega asks "Stay Mega?"; New battle ends Mega and Ultra Burst (Colton, 2026-12-13). The party Battle Bond cap is `bondStandings()` in `src/game/bond.ts`; the trainer's `battleBondLead` picks the holder in a tie (`src/trainer/BondLead.tsx`).
- `src/trainer/`: the trainer sheet (Phase 3b-1), at `#/box/trainer`, with a compact card at the top of the Box screen. One trainer per save: `SaveData.trainer` is optional, so saves from before it still load, and it's absent until the player presses Create trainer. `useSave()` has `createTrainer()` and `updateTrainer(change)`; the model and its maths are in `src/game/trainerSheet.ts`. The team is read live from the party (`slot.area === 'party'`, in slot order), never copied. The picture is shrunk in the browser (`picture.ts`, sizes in `limits.ts`: UI choices, not rules) and stored in the save as a data URL; jsdom has no canvas, so app tests mock `shrinkPicture`, which resolves `null` for an unreadable file. Potion units come from the dataset's `HealthRestored`.
- `src/box/`: the Box screen (Phase 3c): the trainer card, the party down the left, and the current box as a 6×5 grid (`BoxView`, `PartyColumn`, `BoxGrid`), with box names, All boxes and Search. The current box is in the URL (`#/box?box=2`, 1-based). A tap selects a Pokémon (Open sheet / Cancel); with one selected, a tap on another slot moves it there, and desktop can drag too. Every move goes through `movePokemonTo` in `src/save/slots.ts` (via `useSave().movePokemon`): only `slot` changes, a full slot swaps, and the party is always packed (a move into a full party is refused). A party with gaps (from releases) shows packed and is only rewritten when a move touches it. `SaveData.boxNames` is optional (a blank or missing name shows as 'Box N'); `slotLabel(slot, boxNames)` and `boxName()` name boxes everywhere. UI sizes (grid columns, name length, sprite sizes) are in `src/box/limits.ts`: UI choices, not rules. `src/options/`: the Options page (Defense option, Lethal damage toggle), reached by the gear button in the header.
- `src/backup/`: export, import and backups (Phase 3d), on the Backup screen at `#/box/backup`, reached from the Box and Options. Each sheet also has its own Export button. `file.ts` is the `.json` format: one Pokémon (without its slot), the trainer, or the full save, checked with the save's own zod schemas. A file is taken whole or refused, and nothing is written until the player confirms. To change the format, bump `VERSION` there and convert older files in `parseExport`. `names.ts` adds the dataset Name for every `_id`, for other tools; import ignores it. A full save replaces everything; a Pokémon whose `uid` is already here can replace it or come in as a copy with a new `uid`. `SaveData.backup` (optional) dates the last full export and the first change since: every save action that changes something goes through `change()` in `SaveProvider`, which dates it, while `write()` doesn't. The Box reminds the player once that change is old (`src/backup/limits.ts`: UI choices, not rules). `src/save/persist.ts` asks the browser to keep the storage after the first write. Tests replace `files.download`, since jsdom can't download.
- `src/rules/forms.ts`: which forms change freely, which switch on and off (`SWITCH_FORMS`, with their kind and unlock item; Megas come from evolution data), and which are standalone Pokémon. The "Add to Box" button is hidden on switch-only forms.
- `src/test/`: test helpers. `useFixtureData()` / `useRealData()` build a dataset and stub `fetch` to serve it. `renderApp(hash)` is async: React 19 drops a suspended render that starts inside a non-awaited `act`. For the same reason, `setup.ts` runs user events outside `act`. App tests are type-checked by `tsconfig.test.json`, which allows `node:` imports. The app tsconfig excludes them.

## Rules for working here
- **No magic numbers.** Any rule value goes in `src/rules/` as a named export and is imported everywhere it's used. Colton wants to change one variable and have it apply everywhere.
- **Form and evolution behaviour** is decided by Colton. It lives in `src/rules/forms.ts` and `docs/superpowers/specs/2026-12-11-phase-3-sheet-fields.md`. Questions about forms go to Colton; never assume.
- **Rules questions** not answered by the dataset or README go to Colton. Don't guess.
- **Never commit the corebook PDF** (`EN_Pokerole Corebook v3.pdf`; it's gitignored and 182 MB).
- **Never stage `README.md`** unless Colton asks. Stage exact paths, never `git add -A` / `git add .`.
- Use `_id` as the key for dataset records. `DexID` is not unique (the Oinkologne forms share `0916`).
- **HANDOFF.md** When a hook message says context has reached the handoff threshold, or I say "handoff":
    1. Finish the smallest piece of work you're in the middle of. Don't start anything new.
    2. Write HANDOFF.md in the project root, replacing any older one. Keep it under ~150 lines, and point to files by path instead of pasting code. Use these sections:
        - **Goal**: what we're trying to do overall
        - **Done**: what was finished this session, with file paths
        - **In progress**: exactly where you stopped, including any half-finished change
        - **Next steps**: in order and concrete; make the first one small enough to start right away
        - **Decisions & gotchas**: choices made and why, dead ends to avoid, commands that work
        - **Open questions**: anything you need me to decide
    3. Stop and reply only: "Handoff written. Run /clear to start fresh. The new session will load HANDOFF.md."

When a session starts with HANDOFF.md loaded:
- Check what it says against the repo (git status, the files it names) before relying on it.
- Tell me the next step in two lines and wait for my go-ahead.
- When everything in it is done, delete HANDOFF.md.

## Dataset quirks the build handles
- Learnsets reference `FIre Blast` (typo), and the `Strength` move record's name has a trailing space (`"Strength "`). Names are matched after normalizing (lowercase, no accents, trimmed), so both resolve. Mew's `Any Move` stays unresolved, as a build warning.
- An evolution references `Flabebe` while the record is `Flabébé`; resolved by the same normalization.
- Some DexIDs don't match DDL's pattern (`M1`, `PA`, `GF1`…).
- Evolution `Speed` exists only for `Kind: "Level"` and can be `Unknown`.
- Megas are detected from evolution data (`From` + `Kind: "Mega"`), not by name: `Meganium` and `Yanmega` aren't Megas.
- `scripts/data/fixes.ts` corrects evolution edges in the build: Latios's Mega uses Latiosite (the dataset says Latiasite), Ultra Burst comes from Dusk Mane and Dawn Wings (the dataset links it from plain Necrozma), and Kirlia → Gardevoir is a Medium Level evolution (the dataset gives it Gallade's Dawn Stone). A fix that no longer matches the data gives a `stale-fix` build warning: remove it then.
- Evolutions can disagree between the two Pokémon's records (7 today, e.g. Aipom → Ambipom). The evolving Pokémon's own record is used whole, with a `conflicting-evolution` warning. `Pawmot` lists itself as its pre-evolution; the link is dropped, with a `self-evolution` warning.
- Evolution families aren't always trees: Palafin Zero ↔ Hero and the four Ogerpon masks link to each other. A family's `roots` can be empty; UI must not assume a single root.
- Move `Attributes` are Foundry-only except the roll tags the build keeps (`AccuracyReduction`, `NeverMiss`, `AlwaysCrit`, `IgnoreDefenses`; `scripts/data/moveTags.ts`). `AccuracyReduction` is usually negative, but Bleakwind Storm, Head Smash and Triple Axel give it as a positive number that matches their "Low Accuracy N" text, so its size is used. The tags come from `Attributes` only: Darkest Lariat, Bide and Shadow Force say "Ignore Defenses" in their effect text without the tag.
- Move types include `Typeless` and `Varies` besides the 18 Pokémon types (`TYPE_COLORS` covers only the 18).
- Sprites: use Book sprites everywhere (Colton's decision). Box sprites are missing for 168 Pokémon. Two Book sprites are wrong upstream: `egg.png` is a copy of Alolan Exeggutor and `sceptile-mega-form.png` is plain Sceptile. `BOOK_SPRITE_FIXES` in `src/data/client.ts` swaps in a correct image (the Home egg, and the Book `sceptilemega.png`); remove an entry once the dataset is fixed.
- The page has a set height: the device fills the window (full width) and only its screen (`<main>`, inside a fixed glass frame) scrolls. Content fades out at the screen's top and bottom edges instead of being cut off. The fade is an overlay on the frame (`.screen::after`). Never put a `mask-image` (or a filter) on the scrolling element: it makes every scroll step repaint the whole list, which made scrolling visibly slow. `useScreenScroll` opens new pages at the top and restores the position on Back/Forward. The list screens' search bar sticks to the top of the screen. Typing in it scrolls back to the first result, through `useScrollScreenToTop()` (`src/shell/screen.ts`); filters don't move the scroll position. The sticky offset uses the screen's `--screen-inset-top`, because sticky offsets are measured inside the scroller's padding.
- File/ID names can contain `'` and `%` (`Farfetch'd`, `Zygarde 10%`). Output file names go through `fileSlug`.

## Deploying
- `.github/workflows/update-data.yml` runs nightly (and by hand). It moves the dataset submodule to the latest upstream commit, and commits only if `npm test` and `npm run build` pass. Then it calls the deploy workflow.
- `.github/workflows/deploy.yml` publishes `dist/` to GitHub Pages, but only when the repo variable `PAGES_ENABLED` is `true`.
- **Going live:** make the repo public, set Settings → Pages → Source to "GitHub Actions", and add the repo variable `PAGES_ENABLED=true`. The site is served at `/Pok-Tool/`.
