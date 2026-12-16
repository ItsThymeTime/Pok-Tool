# Phase 3d: Export, import and backups — design

*2026-12-16*

## Intent

A player's trainer and Pokémon live in one browser. Phase 3d lets them keep a copy, move to another device, and hand a single Pokémon to someone else. It also makes losing the save without warning unlikely, which the roadmap names as a failure even if everything else works (§1).

This is the last part of Phase 3. Its exit: players keep their trainer, party and PC in the tool and can move them to another device.

## Already decided (roadmap §4 and §6, field list §1 and §7)
- `.json` files, marked `{ "format": "poketool", "version": 1, … }`. Import checks the version.
- Three shapes: one Pokémon, the trainer on their own, or the full save (trainer, party, all boxes and Options).
- Species, moves, abilities, items and natures are stored by both `_id` and Name.
- A duplicate Pokémon comes in as a copy, or replaces the existing one.
- Ask the browser to keep the storage (`navigator.storage.persist()`).
- Show a "last exported" date, with a gentle reminder when it gets stale.
- Starting over with a new save belongs here (3b-1 design).

## Scope

### Non-goals
- Converters for other tools' formats (roadmap §4: later, if the group asks).
- Merging a full save into the current one. A full save replaces everything.
- Checking that imported numbers are rules-legal. The sheet already shows a build that's over budget.
- Rescuing a save the app can't open. CLAUDE.md says such a save is never overwritten, so import isn't offered there.
- Exporting generated Pokémon (Phase 4, same file format).

### Anti-goals
- An import loses something the player didn't agree to lose.
- A damaged file is partly imported, or leaves a save the app can't open.
- The reminder nags when nothing has changed.

## Approaches

| | Where it lives | Trade-off |
|---|---|---|
| **A (chosen)** | One **Backup** screen (`#/box/backup`), reached from the Box's button (the mockup's ⇩ Export) and from Options. Each sheet also has its own Export button. | One place to look, and room for confirmations. One tap away from the Box. |
| B | A panel that opens inside the Box, like Search. | Stays on the Box, but import confirmations and the backup status crowd the grid, most of all on phones. |
| C | A section in Options. | Least new UI, but the approved mockup puts Export on the Box. |

Chosen by the builder: Colton asked for the plan and the start of development together on 2026-12-16. Every call below marked **(my call)** is open to change.

## The design

### The file
```json
{
  "format": "poketool",
  "version": 1,
  "kind": "pokemon",
  "exportedAt": "2026-12-16T19:30:00.000Z",
  "data": { "speciesId": "snover", "speciesName": "Snover", "…": "…" },
  "names": { "species": { "snover": "Snover" }, "moves": { "powder-snow": "Powder Snow" } }
}
```
- `kind` is `pokemon`, `trainer` or `save`. `data` has the same shape the app saves, so one set of checks covers both.
- `names` lists the Name for every `_id` used in `data`: `species`, `moves`, `abilities`, `items` and `natures`. It's there for other tools, and import ignores it. If the Pokédex data can't be loaded, the export still works with fewer names: a backup matters more.
- One Pokémon is exported without its slot. The save's own backup dates aren't exported.
- File names: `poketool-frosty-2026-12-16.json`, `poketool-trainer-ash-2026-12-16.json`, `poketool-save-2026-12-16.json`.

### Backup screen
- **Export everything**, with "Last exported: 16 Dec 2026" or "You haven't exported this save yet."
- **Export trainer**, when there is a trainer.
- **Import a file**: one file picker for all three shapes. The file says which it is. Nothing is written until the player confirms.
- **This browser**: whether the browser has promised to keep the save, with a button to ask again when it hasn't.
- **Start over**: erases everything after a confirmation.

### Import

| File | Shows | Buttons |
|---|---|---|
| A new Pokémon | "Frosty (Snover), Starter" | Add to Box · Cancel |
| A Pokémon already here (same `uid`) | "You already have this Pokémon: Frosty, in Box 1." | Replace it · Add a copy · Cancel |
| Trainer, none here | "Trainer: Ash" | Import trainer · Cancel |
| Trainer, one here | "This replaces your trainer, Gary. This can't be undone." | Replace trainer · Cancel |
| Full save, nothing here | "Ash and 12 Pokémon" | Import save · Cancel |
| Full save, something here | "This replaces everything: Gary and 8 Pokémon. This can't be undone." | Export current save first · Replace everything · Cancel |

- A new Pokémon or a copy goes to the first free slot, like Add to Box. When everything is full, nothing is added. A copy gets a new `uid`.
- Replace keeps the existing Pokémon's slot.
- A file is refused whole, with one of these messages:
  - "That isn't a PokéTool file."
  - "That file is from a newer version of PokéTool. Reload the page to update, then try again."
  - "That file is damaged, so nothing was imported."
- A full save is damaged if two Pokémon share a slot or a `uid`, or if a slot doesn't exist.
- A trainer picture that isn't image data is dropped, so a file can't make the app load something from the internet **(my call)**.

### Reminder
- The Box shows "You have changes that aren't backed up." with **Export everything** and **Later**.
- It appears **14 days** after the first change that isn't in a backup **(my call)**. No changes, no reminder. Importing a full save counts as backed up.
- **Later** hides it for **7 days** **(my call)**.
- Only a full export counts: one Pokémon or the trainer isn't a backup.

### Saved data
`SaveData.backup?: { exportedAt?: string; changedAt?: string; snoozedUntil?: string }`, all ISO dates. It's optional, so old saves load and the version stays 1. `changedAt` is the first change since the last full export.

### Keeping the storage
After the first successful write in a visit, the app asks the browser to keep the save, unless it already does. Nothing depends on the answer. The Backup screen shows it.

## Rules values
None. The day counts are UI choices, in `src/backup/limits.ts`.
