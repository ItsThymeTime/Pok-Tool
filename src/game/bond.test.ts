import { describe, expect, it } from 'vitest';
import { battleBondLevel } from './bond';

describe('battleBondLevel', () => {
  it.each([
    [2, 2, 0],
    [3, 3, 1],
    [4, 3, 2],
    [5, 4, 4],
    [5, 5, 5],
    [5, 3, 2],
  ])('(%i, %i) is level %i', (happiness, loyalty, level) => {
    expect(battleBondLevel(happiness, loyalty)).toBe(level);
  });
});
