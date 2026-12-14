# Phase 3c: Box Screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Box screen becomes the console-style party column and 6×5 box grid from the approved mockup. Pokémon move by tap-to-select then tap-a-slot (drag also works on desktop). Boxes can be renamed, and there's an All Boxes overview and a search.

**Architecture:**
- **Moves:** one pure function in `src/save/slots.ts` works out every move (swap, party packing, party-full refusal) over the save's Pokémon list. A new `movePokemon` save action applies it in one write.
- **Box names:** an optional `boxNames` in the save, read through `boxName` / `slotLabel`.
- **Screen:** components under `src/box/` replace `BoxList`. The selection is component state, and the current box is a URL param (`?box=2`).

**Tech Stack:** React 19, react-router 8 (hash router), TypeScript ~6, CSS modules, Vitest + Testing Library + jsdom, zod v4. No new dependencies (native HTML5 drag).

**Spec:**
- `docs/superpowers/specs/2026-12-14-phase-3c-box-screen-design.md`: the design Colton approved on 2026-12-14 (option A). It is the authority for this plan.
- `docs/mockups/box-screen.html`: the approved look (`.boxwrap`, `.party-title`, `.pmon`, `.boxhead`, `.grid`, `.cell`, and the phone rules under the `@container` query).

## Global Constraints

- **No magic numbers.** Rule values come from `src/rules/` (`PARTY_SIZE`, `BOX_COUNT`, `BOX_SLOTS`). UI choices (grid columns, name length, sprite sizes) go in `src/box/limits.ts`, commented as UI choices, not rules.
- **Committing:**
  - Stage exact paths only; never `git add -A` or `git add .`.
  - Never stage `README.md` or the corebook PDF.
  - End every commit message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Old saves:** `boxNames` is optional in zod, and the save version stays 1. Opening the Box never writes the save.
- **The screen:** only `<main>` scrolls. Never put a `mask-image` or `filter` on the scroller. Phone layout uses `@container (max-width: 600px)`.
- **Sprites:** Book sprites everywhere, through the existing `Sprite` component.
- **App tests:** `renderApp(hash)` is async. User events run outside `act`. Use `useFixtureData()`. `readSave()` throws until a save exists, so call it inside `waitFor`.
- **Party:** the Pokémon whose `slot.area === 'party'`, in `slot.index` order (`partyMembers`).
- **Copy** is quoted in the tasks; match it exactly.
- Work on a new branch `phase-3c-box-screen` from `main` (the design doc and this plan are already on `main`).

## Review Focus

1. **A move that must not lose or double a Pokémon:** swaps across party and box, moving onto itself, moving into a full party. Pinned in Task 1: `random moves never lose a Pokémon or share a slot`.
2. **Moving the last party member into a box, and the party staying packed** after a member leaves from the middle. Pinned in Task 1: `moving a party member out closes the gap`, and in Task 4: `the last party member can go to a box`.
3. **The selection carries across a box switch and through All Boxes.** Pinned in Task 4: `the selection survives switching boxes`, and in Task 6: `All boxes keeps the selection`.
4. **An old save with a gappy party** (from a release) loads, shows packed, and isn't written until a move. Pinned in Task 3: `a party with gaps shows packed and the save is not written`.
5. **A renamed box shows its name everywhere** (title, search result, Add to Box message), and blank falls back to "Box N". Pinned in Task 2's `boxName` tests and Task 5's app tests.

---

### Task 1: Move logic

**Files:**
- Modify: `src/save/slots.ts`, `src/save/slots.test.ts`

**Interfaces:**
- Produces, in `src/save/slots.ts`:
  - `export type MoveResult = { ok: true; pokemon: PokemonSheet[] } | { ok: false; reason: 'party-full' }`
  - `export function movePokemonTo(pokemon: readonly PokemonSheet[], uid: string, to: Slot): MoveResult`. It returns a new list in the same order; only the `slot`s of moved Pokémon change. Party targets use the packed position: `to.index < party.length` is a member, and anything at or past it is an empty placeholder.
    - **Party → party member:** the two swap places.
    - **Party → placeholder:** it moves to the end of the party.
    - **Box → party member:** the member takes the box slot, and the box Pokémon takes the member's place.
    - **Box → placeholder:** it joins the end of the party, or the move is refused with `party-full` when the party already has `PARTY_SIZE`.
    - **Any → empty box slot:** it moves there. A party member leaving closes the gap.
    - **Any → occupied box slot:** the two swap slots. A party member swapped out is replaced by the box Pokémon at the same party position.
    - **Unknown uid, or a move onto its own slot:** `{ ok: true, pokemon }` unchanged.
    - **Renumbering:** after any change that touches the party, the party is renumbered `0..n-1` in its packed order.
  - `export function boxName(box: number, names: readonly string[] | undefined): string`: the trimmed saved name, or `"Box N"` (1-based) when it's missing or blank.
  - `slotLabel(slot: Slot, names?: readonly string[]): string`: `'Party'` or `boxName(...)`.

- [ ] **Step 1: Write the failing tests** in `slots.test.ts` (sheets from `createSheet` with a stub record, as in `bond.test.ts`):
  - `swapping two party members`: party A0, B1 → move A to party 1 → B0, A1.
  - `a box Pokémon swaps with a party member`: party A0, box C(0,4) → move C to party 0 → C party 0, A box (0,4).
  - `a box Pokémon joins the end of the party`: party A0, B1, box C → move C to party 5 → C party 2.
  - `the party is full`: 6 in the party, box C → move C to party 6 → `{ ok: false, reason: 'party-full' }`. Moving C to party 2 (a member) still swaps.
  - `moving a party member out closes the gap`: party A0, B1, C2 → move B to box (1,0) → A0, C1, B box (1,0).
  - `a party member swaps with an occupied box slot`: party A0, B1, box D(0,0) → move A to box (0,0) → D party 0, B party 1, A box (0,0).
  - `box to box moves and swaps keep gaps`: box E(0,3) → move to (2,29) → E at (2,29), and nothing else changes. Moving E onto F swaps them.
  - `moving onto its own slot or an unknown uid changes nothing`.
  - `a party with gaps is renumbered when a move touches it`: party A0, C2 → move A to party 1 (C) → C0, A1.
  - `random moves never lose a Pokémon or share a slot`: a seeded LCG drives 500 random moves over 10 Pokémon (random uid, random slot across party 0–6 and every box slot). After each move:
    - the uid set is unchanged;
    - no two Pokémon share a slot;
    - the party indexes are exactly `0..n-1`, with `n` ≤ `PARTY_SIZE`.
  - `boxName falls back to Box N`: `boxName(0, undefined)` → `'Box 1'`; `boxName(1, ['A', '  '])` → `'Box 2'`; `boxName(0, [' Fire '])` → `'Fire'`. `slotLabel({ area: 'box', box: 0, index: 3 }, ['Fire'])` → `'Fire'`.
- [ ] **Step 2: Run** `npx vitest run src/save/slots.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` and `npm run lint`. Expected: green.
- [ ] **Step 5: Commit:** `feat(save): move Pokémon between party and boxes`.

### Task 2: Save actions and box names

**Files:**
- Modify: `src/save/types.ts`, `src/save/types.test.ts`, `src/save/SaveContext.ts`, `src/save/SaveProvider.tsx`, `src/save/SaveProvider.test.tsx`, `src/dex/components/AddToBox.tsx`
- Create: `src/box/limits.ts`

**Interfaces:**
- Consumes: `movePokemonTo`, `MoveResult`, `slotLabel` (Task 1).
- Produces:
  - `SaveData.boxNames?: string[]`, with zod `z.array(z.string()).optional()`.
  - `src/box/limits.ts`:
    - `BOX_COLUMNS = 6` (a UI choice: the mockup's 6×5 grid).
    - `BOX_NAME_MAX_LENGTH = 20`.
    - `PARTY_SPRITE_SIZE = 56`, `CELL_SPRITE_SIZE = 48`, `MINI_SPRITE_SIZE = 20`.
  - On `SaveApi`:
    - `movePokemon(uid: string, to: Slot): MoveResult`. It works on the latest save, writes once when the result is ok and something changed, and returns the result.
    - `renameBox(box: number, name: string): void`. It stores `name.trim().slice(0, BOX_NAME_MAX_LENGTH)` at `boxNames[box]`, filling earlier entries with `''`.
  - The Add to Box message uses `slotLabel(result.slot, data.boxNames)`.

- [ ] **Step 1: Write the failing tests.**
  - `types.test.ts`: `a save without box names loads` (no `boxNames` key after parse); `box names round-trip`.
  - `SaveProvider.test.tsx` (a consumer with buttons, as the trainer tests do):
    - `movePokemon writes the move`.
    - `a refused move writes nothing`: full party, store `save` spy not called after the click.
    - `renameBox trims and stores the name`: `'  Fire types  '` → `boxNames[1] === 'Fire types'` with `boxNames[0] === ''`.
- [ ] **Step 2: Run** `npx vitest run src/save`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` and `npm run lint`. Expected: green.
- [ ] **Step 5: Commit:** `feat(save): box names and the move action`.

### Task 3: The Box screen layout

**Files:**
- Create: `src/box/PartyColumn.tsx`, `src/box/BoxGrid.tsx`, `src/box/BoxView.tsx`, `src/box/BoxScreen.test.tsx`
- Modify: `src/screens/BoxScreen.tsx`, `src/box/box.module.css`, `src/box/Box.test.tsx`
- Delete: `src/box/BoxList.tsx`

**Interfaces:**
- Consumes: `partyMembers`, `boxName` (Task 1); `BOX_COLUMNS` and the sprite sizes (Task 2).
- Produces:
  - `BoxView`: the trainer card (unchanged) then the two-column layout. It reads `?box=` (1-based; missing or out of range means Box 1) with `useUrlState`, and owns the selection state that Task 4 adds.
  - **Party column:** a `<section aria-labelledby>` region named "Party", headed "Party" in the mockup's `.party-title` pill.
    - Each member is a button whose accessible name is "{display name}, {rank}", showing the sprite, the name and a rank badge.
    - Then `PARTY_SIZE − n` placeholders, named "Empty party slot {k}" (k is 1-based, counting all 6 places).
  - **Box grid:** a region named by the box's name.
    - Header: "Previous box" ◀ and "Next box" ▶ buttons (wrapping around), with the box name as the title.
    - `BOX_SLOTS` cells in `BOX_COLUMNS` columns. A filled cell is a button named "{display name}, {rank}" showing the sprite.
    - A Pokémon whose species is missing shows its saved name as text.
    - An empty cell is a button named "Empty slot {k}" (1-based).
  - **Empty save:** the line "No Pokémon yet. Add one from the Pokédex." (with the Pokédex link) above the layout.
  - **Phones:** under the `@container` query, the party becomes a sideways row and the grid fills the width (mockup).

- [ ] **Step 1: Write the failing tests** in `BoxScreen.test.tsx`:
  - `the party lists members in order with empty slots`: 2 party Pokémon → buttons "First, Rookie", "Second, Rookie", then "Empty party slot 3" … "Empty party slot 6".
  - `the grid shows Box 1 with 30 slots`: one Pokémon at box (0, 4) → region "Box 1" has 30 buttons, and button 5 is "Frosty, Starter".
  - `Next box and Previous box switch boxes and wrap`: Next → region "Box 2", and the hash contains `box=2`. Previous twice from Box 1 → Box 2 (via Box 3).
  - `the box param opens that box`: `#/box?box=3` → region "Box 3".
  - `a missing species shows its saved name`.
  - `a party with gaps shows packed and the save is not written`: seed party indexes 0 and 3. Both show first, and the store's `save` spy isn't called.
  - In `Box.test.tsx`:
    - Replace `the Box links each Pokémon to its sheet` and `shows the saved name and HP "?"…`, since those move to the new tests and Task 4.
    - Keep `the empty Box points to the Pokédex`.
    - Keep `Add to Box puts Snover in the party`: the party region shows a button named "Snover, Starter".
- [ ] **Step 2: Run** `npx vitest run src/box`. Expected: FAIL.
- [ ] **Step 3: Implement.** Style the screen from the mockup's CSS (party pill, `.pmon` cards, `.cell` squares, round arrows).
- [ ] **Step 4: Run** `npm test` and `npm run lint`. Expected: green.
- [ ] **Step 5: Commit:** `feat(box): party column and box grid`.

### Task 4: Select, move and drag

**Files:**
- Create: `src/box/SelectionBar.tsx`, `src/box/BoxMove.test.tsx`
- Modify: `src/box/BoxView.tsx`, `src/box/PartyColumn.tsx`, `src/box/BoxGrid.tsx`, `src/box/box.module.css`

**Interfaces:**
- Consumes: `movePokemon` (Task 2).
- **Behaviour:**
  - Tapping a Pokémon with nothing selected selects it. Its button gets `aria-pressed="true"` and a highlight.
  - The selection bar, a region named "Selected", shows:
    - "{display name} · {rank}"
    - an **Open sheet** link (`sheetHref(uid)`)
    - a **Cancel** button that deselects.
  - Tapping the selected Pokémon again deselects it.
  - With a selection, tapping any other slot (a Pokémon or an empty slot, in the party or the grid) calls `movePokemon(selected, slot)`:
    - On success, the selection clears.
    - On `party-full`, the selection stays and a status says "The party is full (6)." (using `PARTY_SIZE`).
  - With nothing selected and no Pokémon, the bar shows "Tap a Pokémon to select it, then tap a slot to move it there."
  - **Drag:** every Pokémon button is `draggable` and puts its uid on `dataTransfer` (`text/plain`). Every slot accepts `dragover` (preventDefault) and on `drop` calls `movePokemon(uid, slot)`, with the same refusal message.
  - The selection lives in `BoxView`, so it survives switching boxes.

- [ ] **Step 1: Write the failing tests** in `BoxMove.test.tsx`:
  - `tapping selects and shows Open sheet`: the bar says "Frosty · Starter", and Open sheet's href is `#/box/pokemon/<uid>`.
  - `Cancel and a second tap deselect`.
  - `tap a Pokémon then an empty slot moves it`: box (0,0) → "Empty slot 7" → saved slot `{ area: 'box', box: 0, index: 6 }`, and the selection is gone.
  - `tapping another Pokémon swaps them`: party A with box B → A is in the box and B is in the party.
  - `the selection survives switching boxes`: select a Box 1 Pokémon, press Next box, tap "Empty slot 1" → it's at box 1, index 0.
  - `a full party refuses and says so`: "The party is full (6)." shows, and nothing moves.
  - `the last party member can go to a box`: party A only → move to "Empty slot 1" → the party region shows six empty placeholders.
  - `dragging onto a slot moves it`: `fireEvent.dragStart` on a Pokémon (with a `DataTransfer` stub), `dragOver` and `drop` on "Empty slot 3" → moved.
- [ ] **Step 2: Run** `npx vitest run src/box/BoxMove.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` and `npm run lint`. Expected: green.
- [ ] **Step 5: Commit:** `feat(box): tap to select and move, drag on desktop`.

### Task 5: Renaming boxes

**Files:**
- Modify: `src/box/BoxGrid.tsx`, `src/box/box.module.css`
- Create: `src/box/BoxRename.test.tsx`

**Interfaces:**
- Consumes: `renameBox`, `boxName` (Tasks 1–2), `BOX_NAME_MAX_LENGTH`.
- **Behaviour:**
  - The grid title is a button named "Rename {box name}", showing the name.
  - Pressing it shows a text input labelled "Box name" (`maxLength={BOX_NAME_MAX_LENGTH}`), pre-filled and focused.
  - Enter or blur saves through `renameBox`, and Escape cancels.
  - A blank name saves `''`, so the box shows "Box N".

- [ ] **Step 1: Write the failing tests:**
  - `renaming a box saves and shows the name`: "Fire types" → region "Fire types", and `boxNames[0]` is `'Fire types'`.
  - `Escape cancels`.
  - `a blank name falls back to Box N`.
  - `Add to Box names the renamed box`: a full party with box 1 renamed "Fire types" → Add to Box shows "Added Snover to your Fire types."
- [ ] **Step 2: Run** `npx vitest run src/box/BoxRename.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` and `npm run lint`. Expected: green.
- [ ] **Step 5: Commit:** `feat(box): rename boxes`.

### Task 6: All Boxes

**Files:**
- Create: `src/box/AllBoxes.tsx`, `src/box/BoxAll.test.tsx`
- Modify: `src/box/BoxView.tsx`, `src/box/box.module.css`

**Interfaces:**
- Consumes: `boxName` (Task 1), `MINI_SPRITE_SIZE` (Task 2).
- **Behaviour:**
  - An **All boxes** button (`aria-pressed` while open) under the grid replaces the grid with a region named "All boxes".
  - The region has one button per box, named "{box name}, {n} / {BOX_SLOTS}". Each shows the name, the count and a small `BOX_COLUMNS`-wide grid of `MINI_SPRITE_SIZE` sprites (empty slots blank).
  - Pressing a box sets `?box=` to it and closes the overview. Pressing All boxes again also closes it.
  - The selection is untouched.

- [ ] **Step 1: Write the failing tests:**
  - `All boxes lists every box with its count`: 2 Pokémon in Box 2 → buttons "Box 1, 0 / 30", "Box 2, 2 / 30", "Box 3, 0 / 30".
  - `choosing a box opens it`: region "Box 3", and the overview is gone.
  - `All boxes keeps the selection`: select a Pokémon, open All boxes, pick Box 3, tap "Empty slot 2" → it moved there.
- [ ] **Step 2: Run** `npx vitest run src/box/BoxAll.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` and `npm run lint`. Expected: green.
- [ ] **Step 5: Commit:** `feat(box): All Boxes overview`.

### Task 7: Search

**Files:**
- Create: `src/box/BoxSearch.tsx`, `src/box/BoxSearch.test.tsx`
- Modify: `src/box/BoxView.tsx`, `src/box/box.module.css`

**Interfaces:**
- Consumes: `boxName` / `slotLabel` (Task 1), `normalizeName` (`src/data/normalize.ts`).
- **Behaviour:**
  - A **Search** button (`aria-pressed` while open) shows a search input labelled "Search your Pokémon" above the grid.
  - The input filters the party and every box by display name or species name, with `normalizeName` on both sides.
  - Matches show in a list named "Search results", in party then box order. Each is a button named "{display name}, {rank}, {where}", where `where` is `slotLabel(slot, boxNames)`, with a sprite.
  - No matches: "No Pokémon match." An empty query shows no list.
  - Pressing a result sets `?box=` to its box (a party result leaves the box alone), selects it, and closes the search.
  - Pressing Search again closes it and clears the query.

- [ ] **Step 1: Write the failing tests:**
  - `search finds by nickname and species, accents ignored`: "flabe" finds a Flabébé, and "frost" finds the nickname "Frosty".
  - `results say where each one is, with box names`: a Pokémon in a box renamed "Fire types" → "…, Fire types".
  - `choosing a result opens its box and selects it`: region "Box 2", and the selection bar shows it.
  - `no match says so`.
- [ ] **Step 2: Run** `npx vitest run src/box/BoxSearch.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` and `npm run lint`. Expected: green.
- [ ] **Step 5: Commit:** `feat(box): search the party and boxes`.

### Task 8: Docs and a browser check

**Files:**
- Modify: `CLAUDE.md`:
  - `src/box/`: the layout.
  - Moves go through `movePokemonTo` / `movePokemon`, and the party is always packed by moves.
  - `?box=` in the URL.
  - `boxNames` is optional.
  - UI sizes are in `src/box/limits.ts`.
- Modify: `docs/superpowers/specs/2026-12-11-phase-3-sheet-fields.md` §7: mark 3c as built.

- [ ] **Step 1:** Run `npm run build`. Expected: no errors.
- [ ] **Step 2:** Run `npx vite preview --port 4173 --strictPort` in the background. Seed a save (a trainer, 4 party Pokémon, Pokémon in two boxes, one box renamed) in headless Edge over CDP, reloading the page after seeding.

  Take screenshots at 1280×900 and 390×844 of:
  - `#/box` with a Pokémon selected;
  - All boxes open;
  - search with results.

  Compare with `docs/mockups/box-screen.html`. Stop the preview server by its pid.
- [ ] **Step 3:** Update the docs.
- [ ] **Step 4:** Run `npm test` and `npm run lint`. Expected: green.
- [ ] **Step 5: Commit:** `docs: phase 3c notes`.
