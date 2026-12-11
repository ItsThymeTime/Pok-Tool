/** Battle values — corebook p.56–65, 88–89 (type effects p.52). */

/** A combatant can take at most 5 actions per round (p.57). */
export const MAX_ACTIONS_PER_ROUND = 5;
/** Initiative rolls 1 die (plus Dexterity and Alert) (p.56). */
export const INITIATIVE_DICE = 1;
/** STAB adds 1 die to the damage pool (p.64). */
export const STAB_DICE = 1;
/** A damage pool never falls below 1 die (p.64). */
export const MIN_DAMAGE_POOL = 1;
/** A hit always deals at least 1 damage (p.65). */
export const MIN_DAMAGE = 1;
/** Successes over the requirement needed for a critical hit (p.65). */
export const CRITICAL_MARGIN = 3;
/** Same, for High Critical moves (p.65). */
export const HIGH_CRITICAL_MARGIN = 2;
/** A critical hit adds 2 dice to the damage pool (p.65). */
export const CRITICAL_BONUS_DICE = 2;
/** The move-effect text that marks High Critical moves (p.65). */
export const HIGH_CRITICAL_TAG = 'High Critical';

/** Damage change per type effect step (p.52). */
export const TYPE_EFFECT_DAMAGE = {
  extremely: 2,
  super: 1,
  notVery: -1,
  mostlyIneffective: -2,
} as const;

/** Status conditions (p.88–89). */
export const STATUS_CONDITIONS = [
  '1st Degree Burn',
  '2nd Degree Burn',
  '3rd Degree Burn',
  'Poison',
  'Badly Poisoned',
  'Paralysis',
  'Frozen Solid',
  'Sleep',
  'Confusion',
  'Disable',
  'Flinch',
  'In Love',
] as const;
export type StatusCondition = (typeof STATUS_CONDITIONS)[number];
