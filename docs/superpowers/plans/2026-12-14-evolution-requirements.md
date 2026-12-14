# Evolution Requirements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Evolve refuses an evolution until the Pokémon has the Happiness / Loyalty it needs and the trainer carries the stone it needs; evolving with a stone uses one up. Kirlia → Gardevoir becomes a Medium Level evolution.

**Architecture:** The pure logic goes in `src/game/evolution.ts`: each `EvolutionOption` says which stats and which stone it needs, and `checkEvolution` says what's missing for a given sheet and trainer. `SpeciesChange.tsx` greys out locked choices and, on Confirm, evolves and takes the stone in one `updateWithTrainer` write. The Gardevoir correction is a new `EVOLUTION_FIXES` entry in the data build.

**Tech Stack:** React 19, TypeScript, Vitest + Testing Library, Node data build.

**Spec:** `docs/superpowers/specs/2026-12-14-evolution-requirements-design.md`

## Global Constraints

- No numeric literals in `src/game/` except 0, 1, -1 (ESLint). Thresholds come from the dataset's `value`; names of rule things go in `src/rules/`.
- Only Happiness, Loyalty and the ten evolution stones are enforced. Everything else stays a reminder.
- Happiness / Loyalty are the sheet's own `happiness` / `loyalty`, not the party-capped Battle Bond level.
- Stones match pocket entries by `normalizeName` (dataset item by its record's `Name`, or free text). Big pocket is searched before small pocket.
- Using a stone: quantity − 1; the entry is removed when that leaves 0. Same write as the evolution.
- Stage exact paths; never `git add -A`. Never stage `README.md`. Leave `src/box/box.module.css` (an unrelated uncommitted change) out of every commit.

## Review Focus

1. A stone typed as free text with other case or spacing ("  fire STONE") counts as the stone. → Task 2 test.
2. The last stone in a pocket entry: the entry disappears rather than staying at 0. → Task 2 test.
3. No trainer at all: stone evolutions are locked with the same "in the bag" message, and nothing crashes. → Task 2 and Task 3 tests.
4. The first listed evolution is locked but another is open (Eevee): the panel preselects the first open one, and Confirm works for it. → Task 3 test.
5. The stone disappears between opening the panel and Confirm (another tab, a quick double use): the write does nothing rather than evolving for free. → Task 2 test (`useStone` refuses), Task 3 change function returns `null`.

---

### Task 1: Kirlia → Gardevoir correction in the data build

**Files:**
- Modify: `scripts/data/fixes.ts`
- Test: `scripts/build-data.test.ts` (the real-dataset test, `'builds the real dataset'`)

**Interfaces:**
- Produces: in the built `evolutions.json`, the edge `{ from: 'kirlia', to: 'gardevoir', kind: 'Level', speed: 'Medium' }` with no `item`.

- [ ] **Step 1: Write the failing assertion** at the end of `'builds the real dataset'`:

```ts
expect(edges.find((e) => e.from === 'kirlia' && e.to === 'gardevoir')).toEqual({
  from: 'kirlia',
  to: 'gardevoir',
  kind: 'Level',
  speed: 'Medium',
});
```

- [ ] **Step 2: Run it.** `npx vitest run scripts/build-data.test.ts` → FAIL (the edge is `Special` with `Dawn Stone`).

- [ ] **Step 3: Add the fix** to `EVOLUTION_FIXES`: `from: 'kirlia'`, `to: 'gardevoir'`, `when: { kind: 'Special', item: 'Dawn Stone' }`, `replace: [{ from: 'kirlia', to: 'gardevoir', kind: 'Level', speed: 'Medium' }]`, `why: 'Kirlia → Gardevoir is a Medium Level evolution; only Gallade needs a Dawn Stone (Colton, 2026-12-14).'`. Change the list's doc comment to name both dates.

- [ ] **Step 4: Run it.** Same command → PASS, and the `stale-fix` assertion still passes.

- [ ] **Step 5: Document.** In `CLAUDE.md` ("Dataset quirks", the `scripts/data/fixes.ts` bullet) add "and Kirlia → Gardevoir is a Medium Level evolution (the dataset gives it Gallade's Dawn Stone)". In the field-list `docs/superpowers/specs/2026-12-11-phase-3-sheet-fields.md` §3, under "Dataset fixes the app applies", add the same.

- [ ] **Step 6: Commit** `scripts/data/fixes.ts scripts/build-data.test.ts CLAUDE.md docs/superpowers/specs/2026-12-11-phase-3-sheet-fields.md` — `fix(data): Kirlia evolves into Gardevoir at Medium speed`.

---

### Task 2: Requirement logic

**Files:**
- Modify: `src/rules/evolution.ts`, `src/game/evolution.ts`
- Test: `src/game/evolution.test.ts`

**Interfaces:**
- Consumes: `TrainerSheet`, `PocketEntry` from `src/game/trainerSheet.ts`; `normalizeName` from `src/data/normalize.ts`; `PokemonSheet`.
- Produces (all exported from `src/game/evolution.ts` unless noted):

```ts
// src/rules/evolution.ts
/** The evolution stones (dataset item names). Evolutions that need one are locked without it (Colton, 2026-12-14). */
export const EVOLUTION_STONES = ['Dawn Stone', 'Dusk Stone', 'Fire Stone', 'Ice Stone', 'Leaf Stone',
  'Moon Stone', 'Shiny Stone', 'Sun Stone', 'Thunder Stone', 'Water Stone'] as const;
/** Evolution stats checked against the Pokémon's own value, by dataset `Stat` name. */
export const EVOLUTION_STATS = { Happiness: 'happiness', Loyalty: 'loyalty' } as const;

// src/game/evolution.ts
export interface StatNeed { stat: keyof typeof EVOLUTION_STATS; needs: number }
export interface EvolutionOption {
  targetId: string;
  edge: EvolutionEdge;
  cost: EvolutionCost;
  stats: StatNeed[];
  stone: string | null;     // an EVOLUTION_STONES name
  reminders: string[];      // the parts that are never enforced
}
export interface StoneSource { pocket: 'bigPocket' | 'smallPocket'; index: number }
export interface EvolutionCheck {
  locked: boolean;
  /** "Needs …", or null when nothing is missing and there are no reminders. */
  text: string | null;
  stone: StoneSource | null;
}
export function reminderParts(edge: EvolutionEdge): string[];
export function findStone(trainer: TrainerSheet | undefined, stone: string,
  itemNames: ReadonlyMap<string, string>): StoneSource | null;
export function checkEvolution(option: EvolutionOption, sheet: PokemonSheet,
  trainer: TrainerSheet | undefined, itemNames: ReadonlyMap<string, string>): EvolutionCheck;
export function useStone(trainer: TrainerSheet, from: StoneSource): TrainerSheet;
```

`itemNames` maps a dataset item `_id` to its `Name`. `requirementText` and `EvolutionOption.requirement` are removed; `reminderParts` replaces them.

Rules the code follows:
- **stone:** `edge.item ?? edge.extra?.Stone` when that name is in `EVOLUTION_STONES`, else `null`. Kinds don't matter (Gallade is `Special`).
- **stats:** `edge.stat` in `EVOLUTION_STATS` with a numeric `edge.value`. A non-numeric value stays a reminder.
- **reminderParts:** what `requirementText` listed today (item, `stat value`, special, "a trade", extra values), minus the enforced stone (whether from `item` or `extra.Stone`) and the enforced stat.
- **checkEvolution text:** `Needs ` + missing parts, then reminders, joined by `, `. A missing stat reads `Happiness 4 (has 2)`; a missing stone reads `a Fire Stone in the bag`. `locked` is true when any stat is short or the stone isn't found.

- [ ] **Step 1: Write the failing tests.** Update the existing tests (`requirement` → `reminders`, `requirementText` → `reminderParts`; the Kirlia → Gallade test now expects `stone: 'Dawn Stone'`, `reminders: []`) and add:

```ts
const trainerWith = (big: PocketEntry[], small: PocketEntry[] = []) =>
  ({ ...createTrainer(), bigPocket: big, smallPocket: small });
const items = new Map([['fire-stone', 'Fire Stone'], ['thunder-stone', 'Thunder Stone']]);
const fire = { kind: 'item', itemId: 'fire-stone' } as const;

it('a stat edge needs that stat and leaves no reminder', () => {
  const [o] = evolutionOptions('riolu', family('riolu', [
    { from: 'riolu', to: 'lucario', kind: 'Stat', stat: 'Loyalty', value: '5' }]));
  expect(o.stats).toEqual([{ stat: 'Loyalty', needs: 5 }]);
  expect(o.reminders).toEqual([]);
});
it('Espeon checks Happiness and keeps Sunlight as a reminder', () => {
  const [o] = evolutionOptions('eevee', family('eevee', [{ from: 'eevee', to: 'espeon',
    kind: 'Special', stat: 'Happiness', value: '4', special: 'Sunlight' }]));
  const sheet = { ...snoverSheet, happiness: 2 };
  expect(checkEvolution(o, sheet, undefined, items))
    .toEqual({ locked: true, text: 'Needs Happiness 4 (has 2), Sunlight', stone: null });
  expect(checkEvolution(o, { ...sheet, happiness: 4 }, undefined, items))
    .toEqual({ locked: false, text: 'Needs Sunlight', stone: null });
});
it('Tadbulb names its stone in extra.Stone', () => {
  const [o] = evolutionOptions('tadbulb', family('tadbulb', [{ from: 'tadbulb', to: 'bellibolt',
    kind: 'Stone', extra: { Stone: 'Thunder Stone' } }]));
  expect(o.stone).toBe('Thunder Stone');
  expect(o.reminders).toEqual([]);
});
it('Alolan Raichu needs the stone and keeps the region as a reminder', () => {
  // kind 'Stone', item 'Thunder Stone', extra { Region: 'Alola' } → stone 'Thunder Stone', reminders ['Alola']
});
it('a held item named Stone is not an evolution stone', () => {
  // happiny → chansey, kind 'Level', item 'Oval Stone' → stone null, reminders ['Oval Stone']
});
it('findStone looks in the big pocket, then the small one, by name', () => {
  expect(findStone(trainerWith([], [{ item: fire, quantity: 1 }]), 'Fire Stone', items))
    .toEqual({ pocket: 'smallPocket', index: 0 });
  const text = { kind: 'text', text: '  fire STONE' } as const;
  expect(findStone(trainerWith([{ item: text, quantity: 2 }]), 'Fire Stone', items))
    .toEqual({ pocket: 'bigPocket', index: 0 });
  expect(findStone(trainerWith([{ item: { kind: 'item', itemId: 'gone' }, quantity: 1 }]),
    'Fire Stone', items)).toBeNull();
  expect(findStone(undefined, 'Fire Stone', items)).toBeNull();
});
it('a stone evolution is locked without the stone and says so', () => {
  // option needing 'Fire Stone'; checkEvolution with trainer undefined →
  // { locked: true, text: 'Needs a Fire Stone in the bag', stone: null }
  // with trainerWith([{ item: fire, quantity: 1 }]) → { locked: false, text: null, stone: { pocket: 'bigPocket', index: 0 } }
});
it('useStone takes one, and removes the entry at zero', () => {
  const t = trainerWith([{ item: fire, quantity: 2 }, { item: fire, quantity: 1 }]);
  expect(useStone(t, { pocket: 'bigPocket', index: 0 }).bigPocket)
    .toEqual([{ item: fire, quantity: 1 }, { item: fire, quantity: 1 }]);
  expect(useStone(t, { pocket: 'bigPocket', index: 1 }).bigPocket)
    .toEqual([{ item: fire, quantity: 2 }]);
});
it('useStone refuses a slot that is gone', () => {
  expect(() => useStone(trainerWith([]), { pocket: 'bigPocket', index: 0 })).toThrow();
});
```

`snoverSheet` is any `createSheet(...)` result; build it from a minimal `PokemonRecord` as the file's other tests do.

- [ ] **Step 2: Run them.** `npx vitest run src/game/evolution.test.ts` → FAIL (missing exports).

- [ ] **Step 3: Implement** the constants and the functions above. `useStone` throws `Error('No stone there')` when the entry at `from` is missing, the way `evolve` throws on too few Training Points.

- [ ] **Step 4: Run them.** Same command → PASS. Then `npx tsc -p tsconfig.app.json --noEmit` shows only errors in `SpeciesChange.tsx` (Task 3 fixes them).

- [ ] **Step 5: Commit** `src/rules/evolution.ts src/game/evolution.ts src/game/evolution.test.ts` — `feat(evolve): requirement checks for Happiness, Loyalty and stones`.

---

### Task 3: The Evolve panel locks and uses the stone

**Files:**
- Modify: `src/sheet/SpeciesChange.tsx`, `docs/superpowers/specs/2026-12-11-phase-3-sheet-fields.md` (§3 "Requirement warning")
- Test: create `src/sheet/SheetEvolveRequirements.test.tsx` (real dataset, `useRealData()`, seeding like `SheetBattleFormsReal.test.tsx`; the trainer is seeded with `seedSave({ pokemon, trainer: { ...createTrainer(), bigPocket } })`). Update `src/sheet/SheetEvolve.test.tsx` only if its Charcadet texts change (they shouldn't: special text stays a reminder).

**Interfaces:**
- Consumes: everything Task 2 produces; `loadItems()` from `src/data/client.ts`; `SheetView.trainer` and `SheetView.updateWithTrainer` (`PokemonWithTrainerChange`: return `null` to write nothing).

Behaviour:
- `SpeciesChange` builds `itemNames` from `use(loadItems())` and runs `checkEvolution` per affordable option. The Evolve button shows when any affordable option exists, locked or not.
- The panel radio for a locked choice is `disabled`. The default choice is the first unlocked one, else the first. Each choice's hint is `⚠ {check.text}` when there is text. Confirm is disabled while the chosen evolution is locked.
- The list under the button shows `⚠ {name}: {check.text}` for every option with text (reminders and what's missing).
- Confirm uses `updateWithTrainer((sheet, trainer) => …)`. With no stone: evolve only. With a stone: run `findStone` again on the `trainer` passed in; if it's gone return `null`; else return `{ sheet: evolve(...), trainer: useStone(trainer, source) }`. The notice adds ` Used 1 {stone}.` after the evolved message.

- [ ] **Step 1: Write the failing tests:**

```ts
it('Riolu with Loyalty 3 is locked and says what it needs', async () => {
  seed('riolu', { loyalty: 3 });
  await renderApp(SHEET);
  expect(await screen.findByText('⚠ Lucario: Needs Loyalty 5 (has 3)')).toBeInTheDocument();
  await userEvent.click(await screen.findByRole('button', { name: 'Evolve' }));
  const dialog = await screen.findByRole('dialog', { name: 'Evolve' });
  expect(within(dialog).getByRole('button', { name: 'Confirm' })).toBeDisabled();
});
it('Riolu with Loyalty 5 evolves', async () => {
  // loyalty: 5 → Confirm enabled → saved speciesId 'lucario'
});
it('Pichu needs Happiness 4', async () => {
  // happiness 2 → '⚠ Pikachu: Needs Happiness 4 (has 2)', Confirm disabled; happiness 4 → evolves
});
it('Pikachu with no trainer cannot use a Thunder Stone', async () => {
  // no trainer seeded → both Raichu choices disabled radios, text contains 'Needs a Thunder Stone in the bag'
});
it('Pikachu uses a Thunder Stone from the bag', async () => {
  // trainer bigPocket [{ item: { kind: 'item', itemId: 'thunder-stone' }, quantity: 2 }]
  // Confirm on Raichu → status 'Pikachu evolved into Raichu! Used 1 Thunder Stone.'
  // saved speciesId 'raichu', saved trainer bigPocket[0].quantity 1
});
it('the last stone leaves the pocket', async () => {
  // quantity 1, free-text entry { kind: 'text', text: 'thunder stone' } → after evolving, bigPocket is []
});
it('Eevee preselects the first evolution it can take', async () => {
  // eevee, loyalty 5, happiness 2, no stones → only Sylveon's radio is enabled and checked;
  // Confirm → saved speciesId 'sylveon'
});
it('Kirlia evolves into Gardevoir for 30 Training Points with no stone', async () => {
  // kirlia, trainingPoints 30, no trainer → Gardevoir radio enabled, Gallade radio disabled with
  // 'Needs a Dawn Stone in the bag'; Confirm on Gardevoir → speciesId 'gardevoir', trainingPoints 0
});
```

The real-dataset ids (`riolu`, `pichu`, `pikachu`, `raichu`, `eevee`, `sylveon`, `kirlia`, `gardevoir`, `thunder-stone`) are file names under `public/data/pokemon/` and item `_id`s; check them in the built data before relying on them.

- [ ] **Step 2: Run them.** `npx vitest run src/sheet/SheetEvolveRequirements.test.tsx` → FAIL.

- [ ] **Step 3: Implement** the behaviour above in `SpeciesChange.tsx`. Replace the "Reminders only: they never block the evolution" comment with one saying Happiness, Loyalty and stones lock (Colton, 2026-12-14) and the rest are reminders.

- [ ] **Step 4: Run them.** Same command → PASS. Then `npx vitest run src/sheet src/game` → PASS.

- [ ] **Step 5: Update the field list** §3 "Requirement warning": Happiness, Loyalty and stone requirements now lock the evolution, the stone is used up on evolving, and everything else is still a reminder (Colton, 2026-12-14).

- [ ] **Step 6: Full check.** `npm run lint`, `npm run build`, `npm test`. The known timing-flaky tests (`Box.test.tsx` "Add to Box puts Snover in the party", `TrainerTeam.test.tsx` "the team updates…", `forms.test.ts`) may fail under full-suite load; rerun any failure alone and report it either way.

- [ ] **Step 7: Commit** `src/sheet/SpeciesChange.tsx src/sheet/SheetEvolveRequirements.test.tsx docs/superpowers/specs/2026-12-11-phase-3-sheet-fields.md` (plus `SheetEvolve.test.tsx` if touched) — `feat(evolve): lock evolutions on Happiness, Loyalty and stones; use the stone`.
