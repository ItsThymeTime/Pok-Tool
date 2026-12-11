/**
 * Random Pokémon generator — decided by Colton (spec Phase 4, 2026-12-10).
 */

/** Legendaries can be generated this many ranks below their suggested rank (and any rank above). */
export const LEGENDARY_RANK_OFFSET_BELOW = 1;
/** Other species can be generated this many ranks either side of their suggested rank. */
export const STANDARD_RANK_SPREAD = 1;
/** Weight (in %) of a non-legendary generating at its suggested rank. */
export const SUGGESTED_RANK_WEIGHT = 60;
/** Weight (in %) of each neighbouring rank. At Starter/Champion the missing side's weight goes to the suggested rank. */
export const ADJACENT_RANK_WEIGHT = 20;
