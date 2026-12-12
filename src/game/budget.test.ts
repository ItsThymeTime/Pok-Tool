import { describe, expect, it } from 'vitest';
import { budget, stepRefusal } from './budget';

describe('budget', () => {
  it("budget reports what's left, negative when over", () => {
    expect(budget(10, 4)).toEqual({ total: 10, spent: 4, left: 6 });
    expect(budget(2, 5).left).toBe(-3);
  });

  it('stepRefusal checks the budget before the cap', () => {
    expect(stepRefusal(5, 2, 0, 5, 1)).toBe('no-points');
    expect(stepRefusal(5, 2, 3, 5, 1)).toBe('at-limit');
    expect(stepRefusal(1, 0, 3, 5, -1)).toBe('at-minimum');
    expect(stepRefusal(2, 1, 3, 5, 1)).toBeNull();
  });
});
