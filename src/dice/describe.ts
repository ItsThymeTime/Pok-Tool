/** The words for a roll's result, shared by the roller and the history. */
import type { DiceRoll, PoolRoll } from '../game/dice';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "3 successes", or "1 success (−1 accuracy)" when the penalty took some away. */
export function describeSuccesses(roll: PoolRoll): string {
  const successes = count(roll.successes, 'success', 'successes');
  return roll.removed ? `${successes} (−${roll.removed} accuracy)` : successes;
}

/** "Success", "Failure — 1 short" or "Critical failure — 3 short"; null with no requirement. */
export function describeOutcome(roll: PoolRoll): string | null {
  switch (roll.outcome) {
    case null:
      return null;
    case 'success':
      return 'Success';
    case 'failure':
      return `Failure — ${roll.shortBy} short`;
    case 'critical-failure':
      return `Critical failure — ${roll.shortBy} short`;
  }
}

/** The whole result on one line, e.g. "2 successes · Failure — 1 short". */
export function describeRoll(roll: DiceRoll): string {
  if (roll.kind === 'chance') return roll.triggered ? 'Triggered!' : 'No effect';
  return [describeSuccesses(roll), describeOutcome(roll)].filter(Boolean).join(' · ');
}
