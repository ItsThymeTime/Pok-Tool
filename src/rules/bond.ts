/** Happiness, Loyalty and Battle Bond values. */

/** Lowest value for Happiness and Loyalty (p.28). */
export const BOND_TRAIT_MIN = 0;
/** Highest value for Happiness and Loyalty (p.28). */
export const BOND_TRAIT_MAX = 5;

export interface BattleBondLevel {
  level: number;
  /** Minimum Happiness. */
  happiness: number;
  /** Minimum Loyalty. */
  loyalty: number;
}

/** Battle Bond levels (p.615). Minimums decided by Colton, 2026-12-11. */
export const BATTLE_BOND_LEVELS: BattleBondLevel[] = [
  { level: 1, happiness: 3, loyalty: 3 },
  { level: 2, happiness: 4, loyalty: 3 },
  { level: 3, happiness: 4, loyalty: 4 },
  { level: 4, happiness: 5, loyalty: 4 },
  { level: 5, happiness: 5, loyalty: 5 },
];

/** Battle Bond level that gives the once-per-battle full heal (p.614–615). */
export const BATTLE_BOND_HEAL_LEVEL = 5;

/** Battle Bond level at which the Pokémon transforms (p.615). */
export const BATTLE_BOND_TRANSFORM_LEVEL = 5;
