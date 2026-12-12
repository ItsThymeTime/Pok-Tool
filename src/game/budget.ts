/** Point budgets and −/+ steps, shared by the Pokémon and trainer sheets. */

export type Refusal = 'no-points' | 'at-limit' | 'at-minimum';

/** A change to a sheet: the changed sheet, or why it was refused. */
export type ChangeResult<T> = { ok: true; sheet: T } | { ok: false; reason: Refusal };

export interface Budget {
  total: number;
  spent: number;
  left: number;
}

export function budget(total: number, spent: number): Budget {
  return { total, spent, left: total - spent };
}

export function sum(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}

export function record<K extends string, V>(
  keys: readonly K[],
  value: (key: K) => V,
): Record<K, V> {
  return Object.fromEntries(keys.map((k) => [k, value(k)])) as Record<K, V>;
}

/**
 * Why a +1/−1 step is refused, or null when it's allowed. The budget is checked before
 * the cap (Ruling A). `added` is the points spent on this value, which − can't take below 0.
 */
export function stepRefusal(
  current: number,
  added: number,
  left: number,
  cap: number,
  delta: 1 | -1,
): Refusal | null {
  if (delta > 0) {
    if (left <= 0) return 'no-points';
    if (current >= cap) return 'at-limit';
    return null;
  }
  return added <= 0 ? 'at-minimum' : null;
}

export const refuse = <T>(reason: Refusal): ChangeResult<T> => ({ ok: false, reason });
