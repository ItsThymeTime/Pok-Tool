# Phase 3d: Export, Import and Backups Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Players can export and import one Pokémon, their trainer or the full save as `.json`, and get a gentle reminder when changes aren't backed up.

**Architecture:** `src/backup/` holds the file format (build, parse, names, all pure), the reminder logic, and the Backup screen. New save actions in `SaveProvider` apply an import in one write and keep the backup dates. A file is parsed and checked whole before anything is written.

**Tech Stack:** React 19, react-router 8 (hash router), TypeScript ~6, zod v4, CSS modules, Vitest + Testing Library + jsdom. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-16-phase-3d-export-import-design.md`

## Global Constraints

- **No magic numbers.** UI choices go in `src/backup/limits.ts`, commented as UI choices, not rules.
- **Copy** quoted in the spec is exact.
- **Old saves:** `backup` is optional in zod, and the save version stays 1. Opening a screen never writes the save.
- **Committing:** exact paths only. Never `README.md` or the corebook PDF. `CLAUDE.md` already has an uncommitted change of Colton's: leave that part uncommitted. End every message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **App tests:** `useFixtureData()`, `await renderApp(hash)`, `readSave()` inside `waitFor`.
- Branch: `phase-3d-export-import`.

## Review Focus

1. **A damaged or hand-edited save file** (two Pokémon in one slot, box 9) is refused and the current save is untouched. Task 1: `a save with a shared slot is damaged`; Task 4: `a bad file changes nothing`.
2. **Importing the same Pokémon twice** never makes two with one `uid`. Task 2: `a copy gets its own uid`.
3. **Exporting offline**, when the Pokédex data can't load, still downloads a file. Task 3: `exports without names when the data fails`.
4. **Choosing the same file again** after Cancel works (the input is cleared). Task 4: `the same file can be chosen again`.
5. **A nickname with no Latin letters** still gets a usable file name. Task 1: `fileName falls back`.

---

### Task 1: The file format

**Files:**
- Create: `src/backup/file.ts`, `src/backup/file.test.ts`, `src/backup/names.ts`, `src/backup/names.test.ts`
- Modify: `src/save/types.ts` (export `sheetSchema` and `trainerSchema`; add `BackupInfo` and the optional `backup`), `src/save/types.test.ts`

**Interfaces — produces:**
- `types.ts`: `interface BackupInfo { exportedAt?: string; changedAt?: string; snoozedUntil?: string }`; `SaveData.backup?: BackupInfo`.
- `file.ts`:
  - `type PortablePokemon = Omit<PokemonSheet, 'slot'>`
  - `type ExportContent = { kind: 'pokemon'; data: PortablePokemon } | { kind: 'trainer'; data: TrainerSheet } | { kind: 'save'; data: SaveData }`
  - `pokemonContent(sheet: PokemonSheet): ExportContent` (drops `slot`), `saveContent(save: SaveData): ExportContent` (drops `backup`)
  - `exportText(content: ExportContent, names: ExportNames, at: Date): string`
  - `parseExport(text: string): { ok: true; content: ExportContent; exportedAt: string } | { ok: false; reason: 'not-poketool' | 'newer' | 'damaged' }`
  - `fileName(content: ExportContent, at: Date): string`, using the local date
- `names.ts`:
  - `type ExportNames = Record<'species' | 'moves' | 'abilities' | 'items' | 'natures', Record<string, string>>`
  - `type NamedRecord = { _id: string; Name: string }`
  - `collectNames(content: ExportContent, dataset: { species: NamedRecord[]; moves: NamedRecord[]; abilities: NamedRecord[]; items: NamedRecord[]; natures: NamedRecord[] }): ExportNames`. Covers battle-form bases, `formBuilds`, held items and both pockets. Ids the dataset doesn't have are left out, except species, which use the sheet's saved name. Abilities are saved by name, so they're looked up by `normalizeName`.

- [ ] **Step 1: Write the failing tests.**
  - `file.test.ts`: `each kind round-trips`; `a Pokémon is exported without its slot`; `a save is exported without its backup dates`; `text that is not JSON, or another format, is not a PokéTool file` (`'hello'`, `'null'`, `'[]'`, `'{"format":"x"}'`); `version 2 is newer`; `a missing field is damaged`; `an unknown kind is damaged`; `a save with a shared slot is damaged`; `a save with a shared uid is damaged`; `a slot that does not exist is damaged` (box `BOX_COUNT`, index `-1`, index `0.5`, party index `PARTY_SIZE`); `a save party with gaps is fine`; `a picture that is not image data is dropped` (`https://example.com/a.png` → `null`, `data:image/jpeg;base64,AAA` kept; in a trainer file and a save file); `fileName` → `poketool-flabebe-2026-12-16.json` for nickname `Flabébé`, `poketool-trainer-ash-…`, `poketool-save-…`; `fileName falls back` (nickname `ピカ` → the species name; trainer with no name → `poketool-trainer-…`).
  - `names.test.ts`: one sheet with a move, held item, nature, ability, `formBuilds` and `battleForm`, plus a trainer with a pocket item and nature → the exact `ExportNames`; `a species missing from the dataset keeps its saved name`.
  - `types.test.ts`: `a save without backup dates loads`; `backup dates round-trip`.
- [ ] **Step 2:** `npx vitest run src/backup src/save/types.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(backup): the export file format`.

### Task 2: Save actions, backup dates and storage

**Files:**
- Create: `src/save/persist.ts`, `src/save/persist.test.ts`, `src/save/SaveImport.test.tsx`
- Modify: `src/save/SaveContext.ts`, `src/save/SaveProvider.tsx`

**Interfaces:**
- Consumes: `PortablePokemon`, `BackupInfo` (Task 1).
- Produces, on `SaveApi`:
  - `importPokemon(sheet: PortablePokemon, options: { replace: boolean }): AddResult`. With `replace` and a matching `uid`, it takes that Pokémon's slot. Otherwise it goes to the first free slot, with a new `uid` if its own is taken.
  - `importTrainer(trainer: TrainerSheet): void`
  - `replaceSave(next: SaveData, exportedAt?: string): void`. `backup` becomes `{ exportedAt }`, or is left out.
  - `markExported(at: string): void` sets `backup` to `{ exportedAt: at }`.
  - `snoozeBackup(until: string): void` sets `snoozedUntil`.
  - Every other action that changes the save sets `backup.changedAt` to now if it isn't set.
- Produces, in `persist.ts`:
  - `storageKept(): Promise<boolean | null>` (null when the browser can't say)
  - `askToKeepStorage(): Promise<boolean | null>` (asks only if it isn't kept already; never rejects)
  - The session calls `askToKeepStorage()` once, after its first successful write.

- [ ] **Step 1: Write the failing tests.**
  - `SaveImport.test.tsx` (a consumer that hands its `SaveApi` to the test): `a new Pokémon keeps its uid and takes the first free slot`; `a copy gets its own uid`; `replace keeps the slot`; `a full Box adds nothing` (no write); `importTrainer replaces the trainer`; `replaceSave replaces everything and counts as backed up`; `the first change is dated, and later ones keep the date`; `markExported clears the change date`; `a change that writes nothing is not dated`.
  - `persist.test.ts`, stubbing `navigator.storage`: `null without the API`; `does not ask when already kept`; `a rejected request gives null`. In `SaveImport.test.tsx`: `asks once, after the first write`.
- [ ] **Step 2:** `npx vitest run src/save`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(save): import actions, backup dates and the storage request`.

### Task 3: Exporting, and the Backup screen

**Files:**
- Create: `src/backup/download.ts` (`files.download(name: string, text: string): void`, an object so tests can replace it, like `page.ts`), `src/backup/useExport.ts`, `src/backup/ExportButton.tsx`, `src/backup/BackupScreen.tsx`, `src/backup/StorageStatus.tsx`, `src/backup/backup.module.css`, `src/backup/Export.test.tsx`
- Modify: `src/routes.tsx` (`box/backup`), `src/dex/links.ts` (`backupHref = '/box/backup'`), `src/box/BoxView.tsx`, `src/box/box.module.css`, `src/options/OptionsScreen.tsx`, `src/sheet/PokemonSheetScreen.tsx`, `src/trainer/TrainerSheetScreen.tsx`

**Interfaces:**
- Consumes: Tasks 1 and 2.
- Produces: `useExport(): (content: ExportContent) => Promise<void>`. It loads the names (a failed file gives no names for its table), downloads, and calls `markExported` for a full save. `ExportButton({ content, children })`.

Behaviour:
- The Box's action row gains a link "Export / Import"; Options gains a "Backup" link.
- The Pokémon sheet has "Export" beside Release, also when its species is missing. The trainer sheet has "Export trainer".
- The Backup screen shows the spec's Export and "This browser" parts. Dates show as `16 Dec 2026`.
- StorageStatus copy: kept → "This browser has agreed to keep your save."; not kept → "This browser may clear your save if it runs short of space. Export a backup now and then." with **Ask the browser to keep it**; unknown → "This browser can't say whether it will keep your save. Export a backup now and then."

- [ ] **Step 1: Write the failing tests** (spy on `files.download`): `Export everything downloads the save and dates it`; `Export trainer downloads the trainer` (and doesn't date the save); `no trainer, no Export trainer`; `a sheet exports its Pokémon, with names`; `exports without names when the data fails`; `the Box and Options link to Backup`; `the storage status can ask again`.
- [ ] **Step 2:** `npx vitest run src/backup`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** `npm test`, `npm run lint`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(backup): export a Pokémon, the trainer or the full save`.

### Task 4: Importing and starting over

**Files:**
- Create: `src/backup/ImportPanel.tsx`, `src/backup/StartOver.tsx`, `src/backup/Import.test.tsx`
- Modify: `src/backup/BackupScreen.tsx`

Behaviour: the spec's Import table and messages, exactly. Results show in a `role="status"` line: "Added {name} to your {where}." with an Open sheet link, "Replaced {name}.", "Imported your trainer.", "Imported your save.", or "Your party and all {BOX_COUNT} boxes are full." Start over asks "Erase {summary}, box names and options? This can't be undone." with **Export current save first**, **Erase everything** and **Cancel**.

- [ ] **Step 1: Write the failing tests** (upload `new File([text], 'x.json')` to the field labelled "Import a file"): `a new Pokémon is added`; `a duplicate can replace`; `a duplicate can be added as a copy`; `a full Box says so`; `a trainer replaces the current one after confirming`; `a save replaces everything after confirming`; `Cancel changes nothing`; `a bad file changes nothing` (all three messages); `the same file can be chosen again`; `Start over erases after confirming`.
- [ ] **Step 2:** `npx vitest run src/backup/Import.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** `npm test`, `npm run lint`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(backup): import files and start over`.

### Task 5: The backup reminder

**Files:**
- Create: `src/backup/limits.ts` (`BACKUP_REMIND_AFTER_DAYS = 14`, `BACKUP_SNOOZE_DAYS = 7`, `MS_PER_DAY`), `src/backup/reminder.ts`, `src/backup/reminder.test.ts`, `src/backup/BackupReminder.tsx`, `src/backup/BackupReminder.test.tsx`
- Modify: `src/screens/BoxScreen.tsx`

**Interfaces — produces:** `backupDue(backup: BackupInfo | undefined, now: number): boolean`; `snoozeUntil(now: number): string`.

- [ ] **Step 1: Write the failing tests.**
  - `reminder.test.ts`: no `backup`, or no `changedAt` → false; 13 days → false; 14 days → true; snoozed until tomorrow → false; snooze passed → true; an unreadable date → false.
  - `BackupReminder.test.tsx`: `shows on the Box when changes are old`; `Export everything clears it`; `Later hides it and saves the snooze`; `not shown for recent changes, and nothing is written`.
- [ ] **Step 2:** `npx vitest run src/backup`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** `npm test`, `npm run lint`, `npm run build`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(backup): remind the player to back up`.

### Task 6: Check it in a browser, and the notes

**Files:** Modify `CLAUDE.md` (Layout: `src/backup/`), `docs/superpowers/specs/2026-12-11-phase-3-sheet-fields.md` §7 (3d is built).

- [ ] **Step 1:** Run the app. Export a full save, start over, and import the file: the Box looks the same. Look at the Backup screen at desktop and phone widths.
- [ ] **Step 2:** Write the notes. Commit only this phase's lines: `docs: phase 3d notes`.
