/**
 * Alternate forms, by dataset `_id`. Decided by Colton, 2026-12-11 (field list §3).
 * Megas aren't listed: they're found from evolution kind `Mega`.
 */

/** Forms a Pokémon can change between freely; each array is one set. */
export const CHANGE_FORM_GROUPS: readonly (readonly string[])[] = [
  [
    'rotom',
    'rotom-heat-form',
    'rotom-wash-form',
    'rotom-frost-form',
    'rotom-fan-form',
    'rotom-mow-form',
    'rotom-dex-form',
  ],
  ['deoxys', 'deoxys-attack-form', 'deoxys-defense-form', 'deoxys-speed-form'],
  [
    'ogerpon-teal-mask-form',
    'ogerpon-wellspring-mask-form',
    'ogerpon-hearthflame-mask-form',
    'ogerpon-cornerstone-mask-form',
  ],
  ['tornadus', 'tornadus-therian-form'],
  ['thundurus', 'thundurus-therian-form'],
  ['landorus', 'landorus-therian-form'],
  ['enamorus', 'enamorus-therian-form'],
  ['giratina', 'giratina-origin-form'],
  ['shaymin', 'shaymin-sky-form'],
  ['hoopa', 'hoopa-unbound-form'],
  ['keldeo', 'keldeo-resolute-form'],
  ['kyurem', 'kyurem-black-form', 'kyurem-white-form'],
  ['necrozma', 'necrozma-dusk-mane-form', 'necrozma-dawn-wings-form'],
  ['zygarde-cell', 'zygarde-10', 'zygarde-50', 'zygarde-100'],
  ['aegislash', 'aegislash-blade-form'],
  ['darmanitan', 'darmanitan-zen-form'],
  ['darmanitan-galarian-form', 'darmanitan-galarian-zen-form'],
  ['minior', 'minior-core'],
  ['wishiwashi', 'wishiwashi-swarm-form'],
  ['eiscue', 'eiscue-no-ice-form'],
  ['palafin-zero-form', 'palafin-hero-form'],
  ['meloetta', 'meloetta-pirouette-form'],
  ['terapagos-normal-form', 'terapagos-terastal-form', 'terapagos-stellar-form'],
  ['eternatus', 'eternatus-eternamax-form'],
];

/** The kinds of battle form that switch on and off (field list §3). */
export const BATTLE_FORM_KINDS = ['mega', 'primal', 'ultra-burst', 'battle-bond', 'crown'] as const;
export type BattleFormKind = (typeof BATTLE_FORM_KINDS)[number];

export interface SwitchForm {
  kind: Exclude<BattleFormKind, 'mega'>;
  /** Item `_id` the Pokémon must hold to switch it on. */
  unlockItemId?: string;
}

/** Battle forms besides Megas, which are found from evolution kind `Mega`. */
export const SWITCH_FORMS: Readonly<Record<string, SwitchForm>> = {
  'groudon-primal-form': { kind: 'primal' },
  'kyogre-primal-form': { kind: 'primal' },
  'greninja-battle-bond-form': { kind: 'battle-bond' },
  'zacian-crown-form': { kind: 'crown' },
  'zamazenta-crown-form': { kind: 'crown' },
  'necrozma-ultra-burst-form': { kind: 'ultra-burst', unlockItemId: 'ultranecrozium-z' },
};

/** Forms that switch on and off, besides Megas. */
export const SWITCH_FORM_IDS: readonly string[] = Object.keys(SWITCH_FORMS);

/** Kinds whose original form keeps its own HP, Will and statuses (p.622; field list §3). */
export const SEPARATE_TRACK_KINDS: readonly BattleFormKind[] = ['mega', 'primal', 'ultra-burst'];

/** Kinds that New battle ends (Colton, 2026-12-13). */
export const NEW_BATTLE_ENDS_KINDS: readonly BattleFormKind[] = ['mega', 'ultra-burst'];

/** Megas unlocked by knowing a move (move `_id`) instead of holding a Mega Stone. */
export const MEGA_BY_MOVE: Readonly<Record<string, string>> = {
  'rayquaza-mega-form': 'dragon-ascent',
};

/** Forms that are separate Pokémon, with no switching. */
export const STANDALONE_FORM_IDS: readonly string[] = [
  'oricorio-baile-form',
  'oricorio-pom-pom-form',
  'oricorio-pau-form',
  'oricorio-sensu-form',
  'dialga-origin-form',
  'palkia-origin-form',
  'calyrex-ice-rider-form',
  'calyrex-shadow-rider-form',
];
