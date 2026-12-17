/**
 * Optimized mode (spec Phase 4): moves that make sense together first, then the attributes,
 * skills and social attributes those moves roll (Colton, 2026-12-16; move rule confirmed
 * 2026-12-17).
 */
import type { MoveRecord, PokemonRecord } from '../data/records';
import {
  OPTIMIZED_ATTRIBUTE_FALLBACK,
  OPTIMIZED_SKILL_FALLBACK,
  OPTIMIZED_SUPPORT_SHARE,
  POKEMON_ATTRIBUTES,
  POKEMON_SKILLS,
  SOCIAL_ATTRIBUTES,
  SOCIAL_ATTRIBUTE_START,
  maxMovesKnown,
} from '../rules';
import type { Rng } from './generator';
import { pickOne, shuffle } from './generator';
import {
  baseSheet,
  insightOf,
  isDamaging,
  learnableMoves,
  pickMovesRandom,
  spendPoints,
  type GenerateInput,
} from './generatorBuild';
import {
  attributeBase,
  changeAttribute,
  changeSkill,
  changeSocial,
  type PokemonSheet,
} from './pokemonSheet';

export type Lean = 'Physical' | 'Special';

function categories(move: MoveRecord): string[] {
  return move.Category.split('/').map((c) => c.trim());
}

function isOfLean(move: MoveRecord, lean: Lean): boolean {
  return categories(move).includes(lean);
}

/** Physical or Special: the higher of MaxStrength and MaxSpecial, then more moves, then rng. */
export function leanOf(species: PokemonRecord, pool: readonly MoveRecord[], rng: Rng): Lean {
  if (species.MaxStrength !== species.MaxSpecial)
    return species.MaxStrength > species.MaxSpecial ? 'Physical' : 'Special';
  const damaging = pool.filter(isDamaging);
  const physical = damaging.filter((m) => isOfLean(m, 'Physical')).length;
  const special = damaging.filter((m) => isOfLean(m, 'Special')).length;
  if (physical !== special) return physical > special ? 'Physical' : 'Special';
  return pickOne<Lean>(['Physical', 'Special'], rng) ?? 'Physical';
}

/**
 * Move `_id`s that make sense together: at most `OPTIMIZED_SUPPORT_SHARE` of the slots are
 * support moves; the rest are damaging moves of its lean (its own types first, then other
 * types, preferring one it doesn't cover yet), then damaging moves of the other category.
 */
export function pickMovesOptimized(
  species: PokemonRecord,
  pool: readonly MoveRecord[],
  count: number,
  rng: Rng,
): string[] {
  const lean = leanOf(species, pool, rng);
  const types = [species.Type1, species.Type2].filter((t) => t !== '');
  const damaging = pool.filter(isDamaging);
  const g1 = shuffle(
    damaging.filter((m) => isOfLean(m, lean) && types.includes(m.Type)),
    rng,
  );
  const g2 = shuffle(
    damaging.filter((m) => isOfLean(m, lean) && !types.includes(m.Type)),
    rng,
  );
  const g4 = shuffle(
    damaging.filter((m) => !isOfLean(m, lean)),
    rng,
  );
  const support = shuffle(
    pool.filter((m) => !isDamaging(m)),
    rng,
  );

  const chosen: MoveRecord[] = [];
  /** The next move of G2: one of a type not yet among its types or the moves chosen so far. */
  const nextG2 = (): MoveRecord | undefined => {
    const covered = new Set([...types, ...chosen.map((m) => m.Type)]);
    const index = g2.findIndex((m) => !covered.has(m.Type));
    return g2.splice(index === -1 ? 0 : index, 1)[0];
  };
  const take = (limit: number, sources: (() => MoveRecord | undefined)[]) => {
    for (const next of sources) {
      while (chosen.length < limit) {
        const move = next();
        if (!move) break;
        chosen.push(move);
      }
    }
  };
  const supportSlots = Math.floor(count * OPTIMIZED_SUPPORT_SHARE);
  const damagingSources = [() => g1.shift(), nextG2, () => g4.shift()];
  take(count - supportSlots, damagingSources);
  take(Math.min(count, chosen.length + supportSlots), [() => support.shift()]);
  take(count, [...damagingSources, () => support.shift()]);
  return chosen.map((m) => m._id);
}

/** The options of a dataset field ("Strength/Dexterity"), or none when any isn't in `names`. */
function fieldOptions<K extends string>(field: string, names: readonly K[]): K[] {
  const options = field
    .split('/')
    .map((o) => o.trim())
    .filter((o) => o !== '');
  // Like the move roll: a field with an option outside the list ("Target'sStrength/Special")
  // has no known pool, so it counts for nothing.
  if (!options.every((o) => (names as readonly string[]).includes(o))) return [];
  return options as K[];
}

/** How many times the moves use each name, a choice counting toward its higher option. */
function usage<K extends string>(
  moves: readonly MoveRecord[],
  fields: (move: MoveRecord) => string[],
  names: readonly K[],
  value: (name: K) => number,
): Map<K, number> {
  const counts = new Map<K, number>();
  for (const move of moves) {
    for (const field of fields(move)) {
      const options = fieldOptions(field, names);
      if (options.length === 0) continue;
      // The first listed option wins a tie, as in the move roll.
      const best = options.reduce((a, b) => (value(b) > value(a) ? b : a));
      counts.set(best, (counts.get(best) ?? 0) + 1);
    }
  }
  return counts;
}

/**
 * A chooser for `spendPoints`: the open choice the moves use most (ties by rng), then the
 * first open fallback, then any open choice at random.
 */
function fitChooser<K extends string>(
  counts: (sheet: PokemonSheet) => Map<K, number>,
  fallback: readonly K[],
  rng: Rng,
): (open: K[], sheet: PokemonSheet) => K | null {
  return (open, sheet) => {
    const used = counts(sheet);
    const most = Math.max(0, ...open.map((k) => used.get(k) ?? 0));
    if (most > 0)
      return pickOne(
        open.filter((k) => used.get(k) === most),
        rng,
      );
    return fallback.find((k) => open.includes(k)) ?? pickOne(open, rng);
  };
}

export function fitAttributes(
  sheet: PokemonSheet,
  species: PokemonRecord,
  moves: readonly MoveRecord[],
  rng: Rng,
): PokemonSheet {
  const counts = (s: PokemonSheet) =>
    usage(
      moves,
      (m) => [m.Accuracy1, m.Damage1],
      POKEMON_ATTRIBUTES,
      (a) => attributeBase(species, a) + s.attributePoints[a],
    );
  return spendPoints(
    sheet,
    POKEMON_ATTRIBUTES,
    (s, a) => changeAttribute(s, species, a, 1),
    fitChooser(counts, OPTIMIZED_ATTRIBUTE_FALLBACK, rng),
  );
}

export function fitSkills(
  sheet: PokemonSheet,
  moves: readonly MoveRecord[],
  rng: Rng,
): PokemonSheet {
  const counts = (s: PokemonSheet) =>
    usage(
      moves,
      (m) => [m.Accuracy2],
      POKEMON_SKILLS,
      (k) => s.skills[k],
    );
  return spendPoints(
    sheet,
    POKEMON_SKILLS,
    (s, k) => changeSkill(s, k, 1),
    fitChooser(counts, OPTIMIZED_SKILL_FALLBACK, rng),
  );
}

export function fitSocial(
  sheet: PokemonSheet,
  moves: readonly MoveRecord[],
  rng: Rng,
): PokemonSheet {
  const counts = (s: PokemonSheet) =>
    usage(
      moves,
      (m) => [m.Accuracy1],
      SOCIAL_ATTRIBUTES,
      (a) => SOCIAL_ATTRIBUTE_START + s.socialPoints[a],
    );
  // No fallback list: left-over social points go at random (Colton, 2026-12-16).
  return spendPoints(
    sheet,
    SOCIAL_ATTRIBUTES,
    (s, a) => changeSocial(s, a, 1),
    fitChooser(counts, [], rng),
  );
}

/**
 * Species, rank, then moves (Insight + 3 from its starting Insight), then stats fitted to
 * them. Slots added by a raised Insight get random moves it doesn't know yet.
 */
export function generateOptimized(input: GenerateInput, rng: Rng): PokemonSheet {
  const { species } = input;
  const pool = learnableMoves(species, input.rank, input.moves);
  let sheet = baseSheet(input, rng);
  const ids = pickMovesOptimized(species, pool, maxMovesKnown(insightOf(sheet, species)), rng);
  const chosen = ids.map((id) => pool.find((m) => m._id === id)!);
  sheet = fitAttributes(sheet, species, chosen, rng);
  sheet = fitSkills(sheet, chosen, rng);
  sheet = fitSocial(sheet, chosen, rng);
  const extra = pickMovesRandom(
    pool,
    maxMovesKnown(insightOf(sheet, species)) - ids.length,
    rng,
    ids,
  );
  return { ...sheet, moves: [...ids, ...extra].map((moveId) => ({ moveId })) };
}
