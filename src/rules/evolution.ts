/** Evolution values. */

/** Evolution cost by the evolution's Speed (p.112). */
export const EVOLUTION_COST_BY_SPEED = { Fast: 10, Medium: 30, Slow: 50 } as const;
export type EvolutionSpeed = keyof typeof EVOLUTION_COST_BY_SPEED;

/** Evolutions with no Speed cost nothing. Decided by Colton, 2026-12-11. */
export const OTHER_EVOLUTION_COST = 0;

/** Evolution kinds found in the dataset. */
export const EVOLUTION_KINDS = ['Level', 'Stone', 'Trade', 'Stat', 'Item', 'Special'] as const;

/** The evolution stones, by dataset item name. An evolution that needs one is locked until the trainer carries it, and uses it up (Colton, 2026-12-14). */
export const EVOLUTION_STONES = [
  'Dawn Stone',
  'Dusk Stone',
  'Fire Stone',
  'Ice Stone',
  'Leaf Stone',
  'Moon Stone',
  'Shiny Stone',
  'Sun Stone',
  'Thunder Stone',
  'Water Stone',
] as const;

/** Evolution stats checked against the Pokémon's own value (not the party-capped Battle Bond), by dataset `Stat` name (Colton, 2026-12-14). */
export const EVOLUTION_STATS = { Happiness: 'happiness', Loyalty: 'loyalty' } as const;
export type EvolutionStat = keyof typeof EVOLUTION_STATS;
