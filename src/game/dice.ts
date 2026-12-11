/** Rolling and scoring dice. Every rule value comes from src/rules/dice.ts. */
import {
  CHANCE_DIE_TRIGGER_FACE,
  CRITICAL_FAILURE_MARGIN,
  DIE_SIDES,
  SUCCESS_MIN_FACE,
} from '../rules';

export type PoolOutcome = 'success' | 'failure' | 'critical-failure';

/** A success pool, scored. */
export interface PoolRoll {
  kind: 'pool';
  faces: number[];
  /** Dice showing a success face, before the accuracy penalty. */
  rolledSuccesses: number;
  /** Successes taken away by the accuracy penalty. */
  removed: number;
  /** Successes that count. */
  successes: number;
  /** Successes needed, or null when the roll has no requirement. */
  required: number | null;
  /** Null when the roll has no requirement. */
  outcome: PoolOutcome | null;
  /** How many successes short of the requirement (0 when met or no requirement). */
  shortBy: number;
}

/** Chance Dice, scored. */
export interface ChanceRoll {
  kind: 'chance';
  faces: number[];
  /** Whether the effect happens. */
  triggered: boolean;
}

export type DiceRoll = PoolRoll | ChanceRoll;

/** Roll `count` dice. `random` returns a number in [0, 1), like Math.random. */
export function rollDice(count: number, random: () => number = Math.random): number[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new RangeError(`Can't roll ${count} dice`);
  }
  return Array.from({ length: count }, () => Math.floor(random() * DIE_SIDES) + 1);
}

/** Whether a face counts as a success in a pool. */
export function isSuccessFace(face: number): boolean {
  return face >= SUCCESS_MIN_FACE;
}

/** Whether a face triggers a Chance Dice effect. */
export function isChanceTrigger(face: number): boolean {
  return face >= CHANCE_DIE_TRIGGER_FACE;
}

/**
 * Score a success pool. The accuracy penalty removes successes first; the rest are then
 * compared against the requirement. A requirement of 0 (or none) means "just count".
 */
export function scorePool(
  faces: number[],
  options: { required?: number | null; removeSuccesses?: number } = {},
): PoolRoll {
  const rolledSuccesses = faces.filter(isSuccessFace).length;
  const removed = Math.min(rolledSuccesses, options.removeSuccesses ?? 0);
  const successes = rolledSuccesses - removed;
  const required = options.required ? options.required : null;
  if (required === null) {
    return {
      kind: 'pool',
      faces,
      rolledSuccesses,
      removed,
      successes,
      required,
      outcome: null,
      shortBy: 0,
    };
  }
  const shortBy = Math.max(0, required - successes);
  const outcome: PoolOutcome =
    shortBy === 0 ? 'success' : shortBy >= CRITICAL_FAILURE_MARGIN ? 'critical-failure' : 'failure';
  return { kind: 'pool', faces, rolledSuccesses, removed, successes, required, outcome, shortBy };
}

/** Score Chance Dice: the effect triggers if any die shows the trigger face. */
export function scoreChance(faces: number[]): ChanceRoll {
  return { kind: 'chance', faces, triggered: faces.some(isChanceTrigger) };
}
