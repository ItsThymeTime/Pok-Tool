/** Optional rules a group can switch. */

/** Defense can use Vitality for both, or Vitality and Insight (p.27). */
export const DEFENSE_OPTIONS = ['vitality-both', 'vitality-insight'] as const;
export type DefenseOption = (typeof DEFENSE_OPTIONS)[number];

export const DEFAULT_OPTIONS: { defense: DefenseOption; lethalDamage: boolean } = {
  defense: 'vitality-both',
  lethalDamage: false,
};
