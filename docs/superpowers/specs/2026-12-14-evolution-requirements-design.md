# Evolution requirements: design

## Why

Evolve shows a requirement such as "Needs Loyalty 5" or "Needs Fire Stone", but lets the Pokémon evolve without it, so players skip requirements by accident. From now on Happiness, Loyalty and stone requirements are enforced (Colton, 2026-12-14). This replaces the field list's "the warning is a reminder only" (§3) for those three requirements.

## Goals

- An evolution needing **Happiness N** or **Loyalty N** is locked until the Pokémon's own Happiness / Loyalty is at least N. N comes from the dataset (`stat` + `value`). The battle-bond party cap doesn't apply: it's the sheet's raw value.
- An evolution needing a **stone** is locked until the trainer carries that stone in the big or small pocket. Pocket entries match by name after `normalize` (a dataset item, or free text such as "fire stone"). With no trainer, stone evolutions stay locked.
- **Evolving with a stone uses it up** (Colton, 2026-12-14): one comes off the pocket entry it was found in, and the entry is removed at 0. The Pokémon and the trainer change in one write (`updateWithTrainer`, as a Mega spends a Key Stone charge).
- **Kirlia → Gardevoir** is a Medium Level evolution (30 Training Points), with no stone (Colton, 2026-12-14). The dataset gives it a Dawn Stone, like Gallade, so a new `EVOLUTION_FIXES` entry corrects it. Kirlia → Gallade keeps its Dawn Stone.

## What the player sees

- The Evolve button shows whenever there's an evolution the Training Points allow, even if every one of them is locked.
- In the Evolve panel a locked evolution is listed but can't be chosen. It says what's missing: "Needs Happiness 4 (has 2)", "Needs Loyalty 5 (has 3)", "Needs a Fire Stone in the bag". Confirm stays disabled while the chosen evolution is locked.
- The reminders under the button stay for everything that isn't enforced.
- Confirming a stone evolution says so: "Pikachu evolved into Raichu! Used 1 Thunder Stone."

## Non-goals

These stay reminders: trades, held items (Razor Claw, Oval Stone…), the apples, teacups and other `Item` evolutions, Beauty, Tyrogue's attribute rules, gender, region, time of day, learned moves and other special text. In a mixed requirement only the enforced part locks: Espeon checks Happiness 4, and "Sunlight" stays a reminder.

## Data notes

- A stone is named in `item` on most edges, but in `extra.Stone` on Tadbulb → Bellibolt. Both count.
- Kirlia → Gallade is `kind: "Special"` with `item: "Dawn Stone"`; it is enforced like any stone.
- Stones are the dataset's evolution stones (Fire, Water, Thunder, Leaf, Moon, Sun, Shiny, Dusk, Dawn, Ice). Held items whose names end in "Stone" (Oval Stone) are not stones here.

## Approaches

1. **Lock in the panel, consume on confirm** (picked). Matches how the battle-form switch already locks with a stated reason, and keeps one write for Pokémon + trainer.
2. Hide locked evolutions entirely. Rejected: the player can't see what's missing.
3. Keep evolving free but ask "Use a Fire Stone?". Rejected: it's still a reminder, which is what Colton wants to change.

## Left to the builder

Where the requirement check lives (`src/game/evolution.ts` fits), how stones are recognised (a named list in `src/rules/`, per the no-magic-numbers rule), and the exact wording of the messages.
