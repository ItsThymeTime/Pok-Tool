/**
 * Random Pokémon generator — decided by Colton (spec Phase 4, 2026-12-10; updated 2026-12-16).
 */
import type { PokemonAttribute, PokemonSkill } from './characters';
import { SWITCH_FORM_IDS } from './forms';

/**
 * Every species, Legendaries included, can be generated this many ranks either side of its
 * suggested rank (Colton, 2026-12-16).
 */
export const STANDARD_RANK_SPREAD = 1;
/** Weight (in %) of any species generating at its suggested rank (Colton, 2026-12-16). */
export const SUGGESTED_RANK_WEIGHT = 60;
/** Weight (in %) of each neighbouring rank. At Starter/Champion the missing side's weight goes to the suggested rank. */
export const ADJACENT_RANK_WEIGHT = 20;

/**
 * Never picked at random, though the GM can still choose them by name (Colton, 2026-12-16):
 * the Egg entry, the forms that appear mid-battle, and every switch form (Primal, Ultra Burst,
 * Crowned, Battle Bond). Megas are left out by `isMega`, as everywhere else.
 */
export const GENERATOR_EXCLUDED_IDS: readonly string[] = [
  'egg',
  'aegislash-blade-form',
  'darmanitan-zen-form',
  'darmanitan-galarian-zen-form',
  'minior-core',
  'wishiwashi-swarm-form',
  'eiscue-no-ice-form',
  'palafin-hero-form',
  'meloetta-pirouette-form',
  'terapagos-terastal-form',
  'terapagos-stellar-form',
  'eternatus-eternamax-form',
  ...SWITCH_FORM_IDS,
];

/**
 * Optimized mode: at most this share of the move slots (rounded down) are support moves.
 * A generator choice (design 2026-12-16), not a corebook rule.
 */
export const OPTIMIZED_SUPPORT_SHARE = 1 / 3;
/**
 * Optimized mode: where attribute points go once the attributes its moves use are at their
 * limits, in this order. A generator choice (design 2026-12-16), not a corebook rule.
 */
export const OPTIMIZED_ATTRIBUTE_FALLBACK: readonly PokemonAttribute[] = [
  'Vitality',
  'Insight',
  'Dexterity',
];
/**
 * Optimized mode: where skill points go once the skills its moves use are at the limit, in
 * this order. A generator choice (design 2026-12-16), not a corebook rule.
 */
export const OPTIMIZED_SKILL_FALLBACK: readonly PokemonSkill[] = ['Evasion', 'Alert', 'Clash'];
