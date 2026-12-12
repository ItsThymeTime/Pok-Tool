/** Trainer items. */

/**
 * The potions in the trainer's Potions Pocket, by dataset `_id` (field list §2, p.43).
 * How many HP units each holds comes from the dataset's `HealthRestored`.
 */
export const POTION_IDS = ['potion', 'super-potion', 'hyper-potion'] as const;
export type PotionId = (typeof POTION_IDS)[number];

/** A Key Stone holds 10 Mega charges and recharges once a day (p.622). */
export const KEY_STONE_CHARGES = 10;
