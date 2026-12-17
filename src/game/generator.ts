/**
 * The GM's random Pokémon generator: rank odds and the species pick (spec Phase 4).
 * Every random choice takes an `Rng`, so tests can fix the outcome.
 */
import type { PokemonSummary } from '../data/types';
import {
  ADJACENT_RANK_WEIGHT,
  GENERATOR_EXCLUDED_IDS,
  RANKS,
  STANDARD_RANK_SPREAD,
  SUGGESTED_RANK_WEIGHT,
  rankIndex,
  type Rank,
} from '../rules';

/** Returns a number in [0, 1), like `Math.random`. */
export type Rng = () => number;

/**
 * The weight of every rank for a species with this suggested rank: 0 outside the spread.
 * A rank below the suggested one where it learns no move yet (below `firstMoveRank`) gives its
 * weight to the suggested rank, so a random Legendary never comes out with no moves
 * (Colton, 2026-12-17).
 */
export function rankOdds(suggested: Rank, firstMoveRank: Rank | null = null): Record<Rank, number> {
  const odds = Object.fromEntries(RANKS.map((r) => [r, 0])) as Record<Rank, number>;
  const at = rankIndex(suggested);
  const lowest = firstMoveRank === null ? 0 : rankIndex(firstMoveRank);
  odds[suggested] = SUGGESTED_RANK_WEIGHT;
  for (let step = 1; step <= STANDARD_RANK_SPREAD; step++) {
    for (const index of [at - step, at + step]) {
      const rank = RANKS[index];
      // A side that falls off the end of the ranks, or a lower rank where it learns no move
      // yet, gives its weight to the suggested rank.
      if (rank && (index >= at || index >= lowest)) odds[rank] += ADJACENT_RANK_WEIGHT;
      else odds[suggested] += ADJACENT_RANK_WEIGHT;
    }
  }
  // A random rank never lands where it learns no move (Colton, 2026-12-17): Zygarde 10% is
  // suggested at Ace but learns everything at Master.
  let removed = 0;
  for (const rank of RANKS.slice(0, lowest)) {
    removed += odds[rank];
    odds[rank] = 0;
  }
  if (firstMoveRank !== null && RANKS.every((r) => odds[r] === 0)) odds[firstMoveRank] = removed;
  return odds;
}

/** One item, chosen in proportion to its weight. Null when every weight is 0 (or there are none). */
export function pickWeighted<T>(items: readonly T[], weight: (t: T) => number, rng: Rng): T | null {
  const weights = items.map(weight);
  const total = weights.reduce((sum, w) => sum + w, 0);
  if (total <= 0) return null;
  let roll = rng() * total;
  for (let i = 0; i < items.length; i++) {
    if (weights[i] <= 0) continue;
    roll -= weights[i];
    if (roll < 0) return items[i];
  }
  // Rounding can leave a sliver: the last item with weight takes it.
  return items[weights.findLastIndex((w) => w > 0)];
}

/** One item, every item equally likely. Null for an empty list. */
export function pickOne<T>(items: readonly T[], rng: Rng): T | null {
  return pickWeighted(items, () => 1, rng);
}

/** A shuffled copy (Fisher–Yates). */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A rank rolled from a species' odds. */
export function rollRank(summary: PokemonSummary, rng: Rng): Rank {
  const odds = rankOdds(summary.suggestedRank, summary.firstMoveRank);
  return pickWeighted(RANKS, (r) => odds[r], rng) ?? summary.suggestedRank;
}

/** The species that can be picked at random: no Megas, nothing on the excluded list. */
export function randomPool(index: readonly PokemonSummary[]): PokemonSummary[] {
  return index.filter((s) => !s.isMega && !GENERATOR_EXCLUDED_IDS.includes(s.id));
}

/**
 * The species and rank to generate. A chosen species comes from the full index (Megas and
 * excluded forms included). A blank rank is rolled from the species' odds. With only the
 * rank chosen, each species is weighted by its own odds of having it. Null when nothing fits.
 */
export function pickTarget(
  index: readonly PokemonSummary[],
  input: { speciesId: string | null; rank: Rank | null },
  rng: Rng,
): { summary: PokemonSummary; rank: Rank } | null {
  let summary: PokemonSummary | null;
  if (input.speciesId !== null) {
    summary = index.find((s) => s.id === input.speciesId) ?? null;
  } else if (input.rank === null) {
    summary = pickOne(randomPool(index), rng);
  } else {
    const rank = input.rank;
    summary = pickWeighted(
      randomPool(index),
      (s) => rankOdds(s.suggestedRank, s.firstMoveRank)[rank],
      rng,
    );
  }
  if (!summary) return null;
  return { summary, rank: input.rank ?? rollRank(summary, rng) };
}
