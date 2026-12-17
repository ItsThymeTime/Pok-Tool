/** What the GM screen does with a generated Pokémon: Mega to normal form, and Copy as text. */
import type { MoveRecord, PokemonRecord } from '../data/records';
import type { EvolutionFamily } from '../data/types';
import { POKEMON_ATTRIBUTES, POKEMON_SKILLS, SOCIAL_ATTRIBUTES, SWITCH_FORMS } from '../rules';
import { changeSpecies } from './evolution';
import type { Rng } from './generator';
import { pickOne } from './generator';
import { rollableAbilities } from './generatorBuild';
import { movePools, sheetStats } from './moveRoll';
import type { PokemonSheet, SheetDerived } from './pokemonSheet';

/**
 * The normal forms a battle form switches on from: a Mega's base, or a switch form's (Primal,
 * Crowned, Battle Bond; Ultra Burst has two, Dusk Mane and Dawn Wings). Empty for anything
 * else. Sent to the Box, a battle form arrives as one of these (Colton, 2026-12-16 and -17).
 */
export function normalFormIds(formId: string, family: EvolutionFamily | undefined): string[] {
  const isSwitchForm = Object.hasOwn(SWITCH_FORMS, formId);
  const from = (family?.edges ?? [])
    .filter((e) => e.to === formId && (e.kind === 'Mega' || isSwitchForm))
    .map((e) => e.from);
  return [...new Set(from)];
}

/**
 * A battle form turned into its normal form, for the Box: points cut to the normal form's limits.
 * It keeps its ability when the normal form has it as Ability 1 or 2; otherwise one of those
 * at random (design 2026-12-16).
 */
export function toNormalForm(sheet: PokemonSheet, normal: PokemonRecord, rng: Rng): PokemonSheet {
  const abilities = rollableAbilities(normal);
  const ability = abilities.includes(sheet.ability)
    ? sheet.ability
    : (pickOne(abilities, rng) ?? '');
  return changeSpecies(sheet, normal, ability);
}

const SEP = ' · ';
const UNKNOWN = '—';

/** A plain-text summary for pasting into notes or chat. Lines with nothing to show are left out. */
export function pokemonText(
  view: { sheet: PokemonSheet; species: PokemonRecord; derived: SheetDerived },
  moves: readonly MoveRecord[],
  natureName: string | null,
): string {
  const { sheet, species, derived } = view;
  const types = [species.Type1, species.Type2].filter((t) => t !== '');
  const name = sheet.nickname === '' ? species.Name : `${sheet.nickname} (${species.Name})`;
  const lines: string[] = [`${name}, ${sheet.rank}`];

  lines.push(
    [
      types.join(' / '),
      sheet.ability === '' ? null : `Ability: ${sheet.ability}`,
      natureName === null ? null : `Nature: ${natureName}`,
    ]
      .filter((part) => part !== null && part !== '')
      .join(SEP),
  );
  lines.push(
    [
      `HP ${derived.maxHp}`,
      `Will ${derived.maxWill}`,
      `Def ${derived.defense}`,
      `Sp.Def ${derived.specialDefense}`,
      `Initiative ${derived.initiative}`,
      `Evasion ${derived.evasionPool}`,
      `Clash ${derived.clashPhysicalPool} physical / ${derived.clashSpecialPool} special`,
    ].join(SEP),
  );
  lines.push(
    'Attributes: ' +
      POKEMON_ATTRIBUTES.map(
        (a) => `${a} ${derived.attributes[a]}/${derived.attributeCaps[a]}`,
      ).join(SEP),
  );
  lines.push('Social: ' + SOCIAL_ATTRIBUTES.map((a) => `${a} ${derived.social[a]}`).join(SEP));
  const skills = [
    ...POKEMON_SKILLS.filter((k) => sheet.skills[k] > 0).map((k) => `${k} ${sheet.skills[k]}`),
    ...sheet.extraSkills.filter((s) => s.value > 0).map((s) => `${s.name} ${s.value}`),
  ];
  if (skills.length > 0) lines.push('Skills: ' + skills.join(SEP));

  const byId = new Map(moves.map((m) => [m._id, m]));
  const stats = sheetStats(sheet, derived);
  const moveLines = sheet.moves.flatMap((known) => {
    const move = byId.get(known.moveId);
    if (!move) return [];
    const pools = movePools(move, stats, types, derived.extraSkillDice, known.choice);
    const accuracy = `accuracy ${pools.accuracy ?? UNKNOWN}`;
    const damage = pools.isSupport ? '' : `, damage ${pools.damage ?? UNKNOWN}`;
    return [`- ${move.Name} (${move.Type}, ${move.Category}): ${accuracy}${damage}`];
  });
  if (moveLines.length > 0) lines.push('Moves:', ...moveLines);

  return lines.filter((line) => line !== '').join('\n');
}
