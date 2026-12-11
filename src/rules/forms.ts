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

/** Forms that switch on and off (Phase 3b). */
export const SWITCH_FORM_IDS: readonly string[] = [
  'groudon-primal-form',
  'kyogre-primal-form',
  'greninja-battle-bond-form',
  'zacian-crown-form',
  'zamazenta-crown-form',
  'necrozma-ultra-burst-form',
];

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
