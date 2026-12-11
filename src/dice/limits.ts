/**
 * Limits of the dice roller's controls. These are UI choices, not game rules, so they live
 * here rather than in src/rules/.
 */

/** Quick buttons for pool sizes. */
export const QUICK_POOLS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
/** Quick buttons for Chance Dice; the dataset's effects roll 1–5. */
export const QUICK_CHANCE_DICE = [1, 2, 3, 4, 5];
/** The most dice the roller rolls at once. */
export const MAX_DICE = 20;
/** The highest "successes needed" the roller offers. */
export const MAX_REQUIRED = 10;
/** The largest accuracy penalty the roller offers. */
export const MAX_ACCURACY_PENALTY = 5;
/** Rolls kept in the session history. */
export const DICE_HISTORY_LIMIT = 50;
/** The pool the roller starts with. */
export const DEFAULT_POOL = 2;
/** Chance Dice the roller starts with; most effects in the dataset roll 3. */
export const DEFAULT_CHANCE_DICE = 3;
