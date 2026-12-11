import { describe, expect, it } from 'vitest';
import { rollDice, scoreChance, scorePool } from './dice';

/** A random source that returns the given values in turn. */
function seq(...values: number[]): () => number {
  let i = 0;
  return () => values[i++];
}

describe('rollDice', () => {
  it('maps the random source onto faces 1–6', () => {
    expect(rollDice(3, seq(0, 0.5, 0.999))).toEqual([1, 4, 6]);
  });

  it('rolls no dice for a pool of 0', () => {
    expect(rollDice(0)).toEqual([]);
  });

  it('refuses a negative or fractional pool', () => {
    expect(() => rollDice(-1)).toThrow(RangeError);
    expect(() => rollDice(1.5)).toThrow(RangeError);
  });
});

describe('scorePool', () => {
  it('counts 4, 5 and 6 as successes, with no requirement', () => {
    expect(scorePool([4, 5, 6, 1, 3])).toMatchObject({
      kind: 'pool',
      rolledSuccesses: 3,
      successes: 3,
      removed: 0,
      required: null,
      outcome: null,
      shortBy: 0,
    });
  });

  it('succeeds when the successes meet the requirement', () => {
    expect(scorePool([4, 5, 1], { required: 2 })).toMatchObject({ outcome: 'success', shortBy: 0 });
  });

  it('fails when short by less than the critical margin', () => {
    expect(scorePool([4, 1, 1], { required: 3 })).toMatchObject({ outcome: 'failure', shortBy: 2 });
  });

  it('is a critical failure when 3 short', () => {
    expect(scorePool([1, 1, 1], { required: 3 })).toMatchObject({
      outcome: 'critical-failure',
      shortBy: 3,
    });
  });

  it('removes accuracy-penalty successes before checking the requirement', () => {
    expect(scorePool([6, 6, 1], { required: 2, removeSuccesses: 1 })).toMatchObject({
      rolledSuccesses: 2,
      removed: 1,
      successes: 1,
      outcome: 'failure',
    });
  });

  it('never takes successes below 0', () => {
    expect(scorePool([4, 1], { removeSuccesses: 5 })).toMatchObject({ removed: 1, successes: 0 });
  });

  it('treats a requirement of 0 as no requirement', () => {
    expect(scorePool([4], { required: 0 })).toMatchObject({ required: null, outcome: null });
  });
});

describe('scoreChance', () => {
  it('triggers on any 6', () => {
    expect(scoreChance([1, 6])).toEqual({ kind: 'chance', faces: [1, 6], triggered: true });
  });

  it("doesn't trigger without a 6", () => {
    expect(scoreChance([5, 5, 5]).triggered).toBe(false);
    expect(scoreChance([]).triggered).toBe(false);
  });
});
