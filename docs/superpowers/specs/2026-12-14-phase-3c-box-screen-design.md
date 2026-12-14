# Phase 3c: Box screen — design

*2026-12-14*

## Intent

Players manage their team the way the console games do, instead of every Pokémon landing in add-order. They can see the party and the PC at a glance, move Pokémon between them, name the boxes and find a Pokémon quickly. The roadmap's Box screen (§5, §6 Phase 3) and the approved mockup (`docs/mockups/box-screen.html`) are the authority for the look; this document covers how it works.

Party membership already drives the trainer's Team list (3b-1) and the party Battle Bond cap (3b-2). Moving a Pokémon updates both, since they read the party live.

## Scope

### Goals
- **Layout:** the trainer card on top, the party down the left and the current box as a 6×5 grid on the right, with ◀ Box N ▶ switching. On phones, the party is a sideways-scrolling row above the grid (mockup).
- **Moving:** tap to select, then tap a slot to move. Drag and drop also works on desktop.
- **Box names**, saved in the save.
- **All Boxes:** an overview of every box.
- **Search** across the party and the PC.
- Existing saves keep loading unchanged.

### Non-goals
- **Export** (the mockup's ⇩ Export button): that's 3d.
- **Gender symbols** (mockup): Colton dropped gender (field list §5).
- **More boxes, or a different size:** 3 × 30 and a party of 6 (`src/rules/box.ts`; Colton, 2026-12-11).
- **Moving several Pokémon at once**, and sorting a box.
- **A drag-and-drop library:** native browser drag on desktop, tap-to-move everywhere.

### Anti-goals
- A move loses a Pokémon, or puts two in one slot.
- An existing save is rewritten just by opening the Box.
- Opening a sheet becomes hard to find.

## Approaches considered

The mockup asks a tap to do two things on phones: open the sheet, and pick a Pokémon up to move it. Three ways out:

| | Choice | Trade-off |
|---|---|---|
| **A (chosen)** | A tap **selects**. The line under the grid shows the selection ("Pip · Starter") with an **Open sheet** button, and tapping another slot moves it there. Desktop also drags. | Same on desktop and phone, and moving is direct. Opening a sheet takes one extra tap. |
| B | A tap opens the sheet; a **Move** toggle puts the grid in moving mode. | Opening stays one tap, but there's a mode the player can forget they're in. |
| C | A tap opens the sheet; a long press picks it up on phones. | Quick once known, but hard to discover, and it fights with scrolling. |

Colton picked **A** on 2026-12-14.

## Decided (by Colton)
- Party of 6 and 3 boxes of 30, no adding boxes (2026-12-11).
- Book sprites everywhere, including party and box slots (2026-12-10).
- The mockup's layout: trainer card, party left, 6×5 grid right, ◀ Box N ▶, All boxes, Search (Phase 0 review).
- No gender (2026-12-11).
- Tap selects, then tap a slot to move (A, 2026-12-14).

## The design

### Screen

```
┌ Trainer card (as today) ───────────────────────────────┐
├────────────────┬───────────────────────────────────────┤
│ ● PARTY        │      ◀   Box 1   ▶     (tap name to rename)
│ [spr] Cinder   │  ┌──┬──┬──┬──┬──┬──┐                   │
│       Rookie   │  │  │  │  │  │  │  │  6 × 5            │
│ [spr] Sparky   │  ├──┼──┼──┼──┼──┼──┤                   │
│   …  (≤ 6)     │  …                                     │
│                │  Pip · Starter   [Open sheet] [Cancel] │
│                │  [▦ All boxes] [⌕ Search]              │
└────────────────┴───────────────────────────────────────┘
```

- **Party member card:** sprite, display name and rank badge; no HP, matching the mockup. The trainer sheet's Team list keeps HP. Empty party slots up to 6 show as dashed placeholders, so there's somewhere to drop.
- **Box cell:** the sprite only, with an accessible name of "{name}, {rank}". An empty cell is blank, named "Empty slot {n}".
- **Current box:** remembered in the URL (`#/box?box=2`), like the Dex keeps its filters in URL params, so Back and reload keep it.
- **Empty save:** the party and the grid still show, plus today's "No Pokémon yet. Add one from the Pokédex." line.
- Today's Party / Box 1–3 lists (`BoxList`) are replaced.

### Selecting and moving
- **Tapping a Pokémon** (party or box) selects it. The selection line shows "{name} · {rank}", an **Open sheet** link and a **Cancel** button. Tapping it again deselects it.
- **With one selected, tapping another slot** (empty or full, party or any box) moves the selected Pokémon there. A full slot swaps. The selection then clears.
- The selection survives switching boxes, so a Pokémon can move from Box 1 to Box 3.
- **Drag (desktop):** drag a Pokémon onto a slot to do the same move or swap. Dragging needs no selection first.
- **Party rules:**
  - The party is always packed, in slot order.
  - Moving a party member out closes the gap.
  - Moving into the party:
    - Dropped on a member, it swaps with that member.
    - Dropped on an empty party placeholder, it joins at the end.
    - When the party is full, only swapping works; a move that would make 7 is refused with "The party is full (6)."
  - Moving the last party member out is allowed: an empty party is fine (nothing needs one).
- **Boxes** keep gaps. A move only changes the moved Pokémon's slot (and the swapped one's).
- Each move is one save write that changes `slot` on one or two Pokémon (and renumbers the party when it packs). Nothing else on the sheets changes.
- **Packing only happens when a move writes.** A party with gaps from releases shows packed (`partyMembers` already sorts), and loading never rewrites the save.

### Box names
- Tapping the box title opens an inline text field. Enter or blur saves it, and Escape cancels.
- A blank name falls back to "Box N".
- The name is used everywhere a box is named: the title, All Boxes, search results, and the sheet or Box labels that use `slotLabel`.
- Saved as `SaveData.boxNames?: string[]`. It's optional, so old saves load. A missing entry means "Box N".
- The name length is capped by a UI limit (e.g. 20 characters) in `src/box/limits.ts`, not in `src/rules/`.

### All Boxes
- An **All boxes** button swaps the grid for an overview: one tile per box with its name, "N / 30", and a small 6×5 grid of sprites.
- Tapping a tile shows that box and closes the overview.
- With a Pokémon selected, the overview still works for choosing which box to go to, and the selection carries over.

### Search
- A **Search** button shows a search field above the grid. It filters as you type, by nickname or species name, with accents and case ignored (`normalizeName`).
- Results show as a list: sprite, name, rank and where it is ("Party" or the box's name).
- Tapping a result opens that box (or keeps the party in view) and selects the Pokémon.
- Clearing the search, or pressing Search again, hides the list.

### Save
- `SaveData.boxNames?: string[]`: optional in zod, version stays 1.
- A new save action, `movePokemon(uid: string, to: Slot)`, applies the move rules above in one write. It refuses (writes nothing and returns `{ ok: false, reason: 'party-full' }`) when the party would exceed 6. The pure move logic lives in `src/game/` or `src/save/slots.ts` and is tested without React.
- `renameBox(box: number, name: string)`.

### Rules values
None new: `PARTY_SIZE`, `BOX_COUNT` and `BOX_SLOTS` already exist. The 6-column grid shape is a UI choice (`src/box/limits.ts`), derived so that 6 × 5 = `BOX_SLOTS`.

## Left to the builder
- Component layout under `src/box/`, styling to match the mockup's `.boxwrap`, `.pmon` and `.cell`.
- Drag implementation details (HTML5 `draggable`, `dataTransfer` carrying the uid). Tests drive moves through taps; drag gets a test with `fireEvent.dragStart` / `drop`.
- Exact copy beyond what's quoted.
- Test coverage in the existing style: move logic as pure tests, app tests with `useFixtureData()` and `renderApp('#/box')`.

## Review focus
1. Swapping a box Pokémon with a party member, moving into a full party (refused), and moving the last party member out.
2. A move never leaves two Pokémon in one slot or loses one (a pure test over random moves keeps the uid set and slot uniqueness).
3. The selection carries across box switches and the All Boxes overview.
4. An old save with a gappy party and no box names loads, shows packed, and isn't written until a move.
5. Renaming a box shows the new name in search results and on the grid title, and a blank name falls back to "Box N".
