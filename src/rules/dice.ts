/** Dice — corebook p.35 ("Rolling the Dice"). */

/** All rolls use six-sided dice. */
export const DIE_SIDES = 6;
/** A die showing this face or higher (4, 5, 6) is a success. */
export const SUCCESS_MIN_FACE = 4;
/** Falling this many successes (or more) short of the requirement is a Critical Failure. */
export const CRITICAL_FAILURE_MARGIN = 3;
/**
 * Chance Dice: roll the number of dice an effect asks for; the effect happens if any die
 * shows this face. Decided by Colton, 2026-12-11.
 */
export const CHANCE_DIE_TRIGGER_FACE = 6;
