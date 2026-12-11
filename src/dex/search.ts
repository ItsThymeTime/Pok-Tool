/** Instant, typo-tolerant search over names (Pokémon, moves, abilities). */
import { normalizeName } from '../data/normalize';
import type { PokemonSummary } from '../data/types';
import type { Rank } from '../rules/ranks';

/** Queries shorter than this must match exactly (no typos). */
const FUZZY_MIN_LENGTH = 4;
/** Queries at least this long may have two typos; shorter ones, one. */
const FUZZY_TWO_TYPOS_LENGTH = 8;

/**
 * Match tier for typo-tolerant matches. 0–4 are: exact, prefix, word prefix,
 * every query word in any order, substring.
 */
const FUZZY_TIER = 5;

/** Comparable form of a name: no accents or punctuation, hyphens as spaces. */
export function searchKey(s: string): string {
  return normalizeName(s)
    .replace(/[-_]/g, ' ')
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function allowedTypos(length: number): number {
  if (length < FUZZY_MIN_LENGTH) return 0;
  return length < FUZZY_TWO_TYPOS_LENGTH ? 1 : 2;
}

/** Levenshtein distance. */
function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = row;
  }
  return prev[b.length];
}

/** How well `n` matches `q`: 0 best, `undefined` no match. */
function tier(n: string, q: string): number | undefined {
  if (n === q) return 0;
  if (n.startsWith(q)) return 1;
  const words = n.split(' ');
  if (words.some((w) => w.startsWith(q))) return 2;
  // Every query word starts a word of the name, in any order: "mega manectric"
  // finds "Manectric (Mega Form)", "alolan vulpix" finds "Vulpix (Alolan Form)".
  const queryWords = q.split(' ');
  if (queryWords.length > 1 && queryWords.every((qw) => words.some((w) => w.startsWith(qw)))) {
    return 3;
  }
  if (n.includes(q)) return 4;
  const typos = allowedTypos(q.length);
  // Compare with prefixes a little shorter or longer, so a missing or extra letter is one typo.
  const near = (w: string) => {
    for (let len = q.length - typos; len <= q.length + typos; len++) {
      if (editDistance(q, w.slice(0, len)) <= typos) return true;
    }
    return false;
  };
  if (typos > 0 && [n, ...words].some(near)) return FUZZY_TIER;
  return undefined;
}

/** Items matching `query`, best matches first; ties keep their original order. */
export function rankByName<T>(items: T[], query: string, name: (t: T) => string): T[] {
  const q = searchKey(query);
  if (!q) return items;
  const matches = items
    .map((item, i) => ({ item, i, t: tier(searchKey(name(item)), q) }))
    .filter((r): r is { item: T; i: number; t: number } => r.t !== undefined);
  // Typo matches only help when nothing really matches; otherwise they're noise.
  const real = matches.filter((r) => r.t < FUZZY_TIER);
  return (real.length > 0 ? real : matches)
    .sort((a, b) => a.t - b.t || a.i - b.i)
    .map((r) => r.item);
}

/** Search by name, national number (`6`, `#6`, `006`) or DexID (`0037A`). */
export function searchPokemon(index: PokemonSummary[], query: string): PokemonSummary[] {
  const q = query.trim();
  if (!q) return index;
  const hits: PokemonSummary[] = [];
  if (/^#?\d+$/.test(q)) {
    const n = parseInt(q.replace('#', ''), 10);
    hits.push(...index.filter((p) => p.number === n));
  }
  hits.push(...index.filter((p) => p.dexId.toLowerCase() === q.toLowerCase() && !hits.includes(p)));
  const seen = new Set(hits);
  return [...hits, ...rankByName(index, q, (p) => p.name).filter((p) => !seen.has(p))];
}

export interface PokemonFilters {
  type?: string;
  rank?: Rank;
  legendary?: boolean;
  goodStarter?: boolean;
}

/** Keep Pokémon matching every filter that is set. */
export function filterPokemon(index: PokemonSummary[], f: PokemonFilters): PokemonSummary[] {
  return index.filter(
    (p) =>
      (!f.type || p.types.includes(f.type)) &&
      (!f.rank || p.suggestedRank === f.rank) &&
      (!f.legendary || p.legendary) &&
      (!f.goodStarter || p.goodStarter),
  );
}
