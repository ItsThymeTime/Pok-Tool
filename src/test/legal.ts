import type { MoveRecord, PokemonRecord } from '../data/records';
import { isDamaging, learnableMoves } from '../game/generatorBuild';
import { deriveSheet, type PokemonSheet } from '../game/pokemonSheet';
import {
  CAUGHT_HAPPINESS,
  CAUGHT_LOYALTY,
  POKEMON_ATTRIBUTES,
  POKEMON_SKILLS,
  SOCIAL_ATTRIBUTES,
  SOCIAL_ATTRIBUTE_LIMIT,
  SOCIAL_ATTRIBUTE_START,
} from '../rules';

/** Every rule a generated sheet breaks, in words; [] when it keeps them all. */
export function legalProblems(
  sheet: PokemonSheet,
  species: PokemonRecord,
  moves: readonly MoveRecord[],
): string[] {
  const problems: string[] = [];
  const derived = deriveSheet(sheet, species, 'vitality-both');
  for (const [name, b] of Object.entries(derived.budgets)) {
    if (b.spent > b.total) problems.push(`${name} budget over: ${b.spent}/${b.total}`);
  }
  for (const a of POKEMON_ATTRIBUTES) {
    if (derived.attributes[a] > derived.attributeCaps[a])
      problems.push(`${a} ${derived.attributes[a]} over its cap ${derived.attributeCaps[a]}`);
  }
  for (const s of POKEMON_SKILLS) {
    if (sheet.skills[s] > derived.skillLimit)
      problems.push(`${s} ${sheet.skills[s]} over the skill limit ${derived.skillLimit}`);
  }
  for (const a of SOCIAL_ATTRIBUTES) {
    const value = SOCIAL_ATTRIBUTE_START + sheet.socialPoints[a];
    if (value > SOCIAL_ATTRIBUTE_LIMIT) problems.push(`${a} ${value} over the social limit`);
  }
  if (sheet.moves.length > derived.maxMoves)
    problems.push(`${sheet.moves.length} moves, limit ${derived.maxMoves}`);
  const learnable = learnableMoves(species, sheet.rank, moves);
  const learnableIds = new Set(learnable.map((m) => m._id));
  const ids = sheet.moves.map((m) => m.moveId);
  for (const id of ids) if (!learnableIds.has(id)) problems.push(`${id} isn't learnable`);
  if (new Set(ids).size !== ids.length) problems.push('a move is known twice');
  const byId = new Map(moves.map((m) => [m._id, m]));
  if (learnable.some(isDamaging) && !ids.some((id) => isDamaging(byId.get(id)!)))
    problems.push('no damaging move');
  const abilities = [species.Ability1, species.Ability2].map((a) => a.trim()).filter(Boolean);
  if (abilities.length === 0 ? sheet.ability !== '' : !abilities.includes(sheet.ability))
    problems.push(`ability ${sheet.ability} isn't Ability1 or Ability2`);
  if (sheet.happiness !== CAUGHT_HAPPINESS) problems.push(`happiness ${sheet.happiness}`);
  if (sheet.loyalty !== CAUGHT_LOYALTY) problems.push(`loyalty ${sheet.loyalty}`);
  return problems;
}
