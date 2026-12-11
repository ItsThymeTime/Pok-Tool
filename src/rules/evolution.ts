/** Evolution values. */

/** Evolution cost by the evolution's Speed (p.112). */
export const EVOLUTION_COST_BY_SPEED = { Fast: 10, Medium: 30, Slow: 50 } as const;
export type EvolutionSpeed = keyof typeof EVOLUTION_COST_BY_SPEED;

/** Evolutions with no Speed cost nothing. Decided by Colton, 2026-12-11. */
export const OTHER_EVOLUTION_COST = 0;

/** Evolution kinds found in the dataset. */
export const EVOLUTION_KINDS = ['Level', 'Stone', 'Trade', 'Stat', 'Item', 'Special'] as const;
