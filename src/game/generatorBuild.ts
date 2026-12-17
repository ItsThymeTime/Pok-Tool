/**
 * The generator's sheet build: the base sheet and Random mode (spec Phase 4).
 * Points are spent through the sheet's own `change*` steps, so the limits are the sheet's.
 */
import { normalizeName } from '../data/normalize';
import type { MoveRecord, NatureRecord, PokemonRecord } from '../data/records';
import {
  CAUGHT_HAPPINESS,
  CAUGHT_LOYALTY,
  POKEMON_ATTRIBUTES,
  POKEMON_SKILLS,
  SOCIAL_ATTRIBUTES,
  maxMovesKnown,
  rankIndex,
  type Rank,
} from '../rules';
import type { Rng } from './generator';
import { pickOne, shuffle } from './generator';
import { generateOptimized } from './generatorOptimized';
import {
  attributeBase,
  changeAttribute,
  changeSkill,
  changeSocial,
  createSheet,
  type ChangeResult,
  type PokemonSheet,
  type Slot,
} from './pokemonSheet';

export type StatMode = 'random' | 'optimized';

export interface GenerateInput {
  species: PokemonRecord;
  rank: Rank;
  mode: StatMode;
  moves: readonly MoveRecord[];
  natures: readonly NatureRecord[];
  uid: string;
}

/** A placeholder slot for a generated Pokémon. Never saved: `importPokemon` picks the real one. */
export const GENERATED_SLOT: Slot = { area: 'party', index: 0 };

/** Its learnset at this rank or lower, matched by normalized name, each move once. */
export function learnableMoves(
  species: PokemonRecord,
  rank: Rank,
  moves: readonly MoveRecord[],
): MoveRecord[] {
  const byName = new Map(moves.map((m) => [normalizeName(m.Name), m]));
  const out: MoveRecord[] = [];
  for (const learn of species.Moves) {
    if (rankIndex(learn.Learned) > rankIndex(rank)) continue;
    const move = byName.get(normalizeName(learn.Name));
    if (move && !out.includes(move)) out.push(move);
  }
  return out;
}

/** True when its Category includes Physical or Special. */
export function isDamaging(move: MoveRecord): boolean {
  return move.Category.split('/').some((c) => {
    const category = c.trim();
    return category === 'Physical' || category === 'Special';
  });
}

/** Its Ability 1 and Ability 2, whichever aren't blank. */
export function rollableAbilities(species: PokemonRecord): string[] {
  return [species.Ability1, species.Ability2].map((a) => a.trim()).filter((a) => a !== '');
}

/** `createSheet` plus a random nature and ability, and a newly caught Pokémon's bond. */
export function baseSheet(input: GenerateInput, rng: Rng): PokemonSheet {
  const sheet = createSheet(input.species, input.rank, input.uid, GENERATED_SLOT);
  return {
    ...sheet,
    natureId: pickOne(input.natures, rng)?._id ?? null,
    ability: pickOne(rollableAbilities(input.species), rng) ?? '',
    happiness: CAUGHT_HAPPINESS,
    loyalty: CAUGHT_LOYALTY,
  };
}

/**
 * Spends points one at a time: each goes to a choice picked by `choose` among those whose
 * step is allowed, until no step is allowed (the budget is spent or everything is at its limit).
 */
export function spendPoints<K>(
  sheet: PokemonSheet,
  keys: readonly K[],
  step: (sheet: PokemonSheet, key: K) => ChangeResult,
  choose: (open: K[], sheet: PokemonSheet) => K | null,
): PokemonSheet {
  let current = sheet;
  for (;;) {
    const open = keys.filter((k) => step(current, k).ok);
    const key = open.length === 0 ? null : choose(open, current);
    if (key === null) return current;
    const result = step(current, key);
    if (!result.ok) return current;
    current = result.sheet;
  }
}

export function spreadAttributesRandom(
  sheet: PokemonSheet,
  species: PokemonRecord,
  rng: Rng,
): PokemonSheet {
  return spendPoints(
    sheet,
    POKEMON_ATTRIBUTES,
    (s, a) => changeAttribute(s, species, a, 1),
    (open) => pickOne(open, rng),
  );
}

export function spreadSkillsRandom(sheet: PokemonSheet, rng: Rng): PokemonSheet {
  return spendPoints(
    sheet,
    POKEMON_SKILLS,
    (s, k) => changeSkill(s, k, 1),
    (open) => pickOne(open, rng),
  );
}

export function spreadSocialRandom(sheet: PokemonSheet, rng: Rng): PokemonSheet {
  return spendPoints(
    sheet,
    SOCIAL_ATTRIBUTES,
    (s, a) => changeSocial(s, a, 1),
    (open) => pickOne(open, rng),
  );
}

/**
 * Up to `count` random move `_id`s from the pool, none already in `known`. When the pool has a
 * damaging move and `known` has none, the first pick is a damaging move.
 */
export function pickMovesRandom(
  pool: readonly MoveRecord[],
  count: number,
  rng: Rng,
  known: readonly string[] = [],
): string[] {
  const left = pool.filter((m) => !known.includes(m._id));
  const picked: string[] = [];
  const knowsDamaging = pool.some((m) => known.includes(m._id) && isDamaging(m));
  if (count > 0 && !knowsDamaging) {
    const first = pickOne(left.filter(isDamaging), rng);
    if (first) picked.push(first._id);
  }
  for (const move of shuffle(left, rng)) {
    if (picked.length >= count) break;
    if (!picked.includes(move._id)) picked.push(move._id);
  }
  return picked;
}

/** The sheet's current Insight score (base + points). */
export function insightOf(sheet: PokemonSheet, species: PokemonRecord): number {
  return attributeBase(species, 'Insight') + sheet.attributePoints.Insight;
}

/** A complete, rules-legal generated Pokémon. */
export function generatePokemon(input: GenerateInput, rng: Rng): PokemonSheet {
  if (input.mode === 'optimized') return generateOptimized(input, rng);
  const { species } = input;
  let sheet = baseSheet(input, rng);
  sheet = spreadAttributesRandom(sheet, species, rng);
  sheet = spreadSkillsRandom(sheet, rng);
  sheet = spreadSocialRandom(sheet, rng);
  const pool = learnableMoves(species, input.rank, input.moves);
  const ids = pickMovesRandom(pool, maxMovesKnown(insightOf(sheet, species)), rng);
  return { ...sheet, moves: ids.map((moveId) => ({ moveId })) };
}
