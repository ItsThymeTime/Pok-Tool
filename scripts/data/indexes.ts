import type {
  AbilityHolder,
  AbilitySlot,
  BuildWarning,
  MoveLearner,
  PokemonSummary,
} from '../../src/data/types.ts';
import type { Dataset } from './load.ts';
import { normalizeName } from '../../src/data/normalize.ts';
import { RANKS, type Rank } from '../../src/rules/ranks.ts';
import type { RawPokemon } from './schemas.ts';

/** URL-safe file name for an id: every character outside [a-z0-9-] becomes '-'. */
export function fileSlug(id: string): string {
  return id.toLowerCase().replace(/[^a-z0-9-]/g, '-');
}

/** A Mega form evolves *from* its base with Kind "Mega" (names like Meganium don't count). */
export function isMega(p: RawPokemon): boolean {
  return p.Evolutions.some((e) => e.From !== undefined && e.Kind === 'Mega');
}

/** Map normalized names to `_id`s. */
export function nameIndex(records: { Name: string; _id: string }[]): Map<string, string> {
  return new Map(records.map((r) => [normalizeName(r.Name), r._id]));
}

/** The lowest rank of a learnset entry that names a move in the dataset; null when none does. */
function firstMoveRank(p: RawPokemon, moveIds: Map<string, string>): Rank | null {
  const ranks = p.Moves.filter((m) => moveIds.has(normalizeName(m.Name))).map((m) =>
    RANKS.indexOf(m.Learned),
  );
  return ranks.length === 0 ? null : RANKS[Math.min(...ranks)];
}

export function buildSummaries(d: Dataset): PokemonSummary[] {
  const byFile = new Map<string, string>();
  const moveIds = nameIndex(d.moves);
  const summaries = d.pokemon.map((p): PokemonSummary => {
    const file = fileSlug(p._id);
    const clash = byFile.get(file);
    if (clash !== undefined) {
      throw new Error(`File name collision: "${clash}" and "${p._id}" both become "${file}"`);
    }
    byFile.set(file, p._id);
    return {
      id: p._id,
      file,
      dexId: p.DexID,
      number: p.Number,
      name: p.Name,
      types: [p.Type1, p.Type2].filter(Boolean),
      suggestedRank: p.RecommendedRank,
      legendary: p.Legendary,
      goodStarter: p.GoodStarter,
      isMega: isMega(p),
      image: p.Image,
      firstMoveRank: firstMoveRank(p, moveIds),
    };
  });
  return summaries.sort(
    (a, b) => a.number - b.number || a.dexId.localeCompare(b.dexId) || a.name.localeCompare(b.name),
  );
}

export function buildMoveLearners(d: Dataset): {
  learners: Record<string, MoveLearner[]>;
  warnings: BuildWarning[];
} {
  const moveIds = nameIndex(d.moves);
  const learners: Record<string, MoveLearner[]> = {};
  const warnings: BuildWarning[] = [];
  for (const p of d.pokemon) {
    // Some learnsets repeat a move at the same rank (e.g. Smeargle's Sketch).
    const seen = new Set<string>();
    for (const learn of p.Moves) {
      const moveId = moveIds.get(normalizeName(learn.Name));
      if (moveId === undefined) {
        warnings.push({ kind: 'unknown-move', from: p._id, ref: learn.Name });
        continue;
      }
      const key = `${moveId}\u0000${learn.Learned}`;
      if (seen.has(key)) continue;
      seen.add(key);
      (learners[moveId] ??= []).push({ pokemonId: p._id, rank: learn.Learned });
    }
  }
  return { learners, warnings };
}

const ABILITY_SLOTS: [AbilitySlot, (p: RawPokemon) => string][] = [
  ['ability1', (p) => p.Ability1],
  ['ability2', (p) => p.Ability2],
  ['hidden', (p) => p.HiddenAbility],
  ['event', (p) => p.EventAbilities],
];

export function buildAbilityHolders(d: Dataset): {
  holders: Record<string, AbilityHolder[]>;
  warnings: BuildWarning[];
} {
  const abilityIds = nameIndex(d.abilities);
  const holders: Record<string, AbilityHolder[]> = {};
  const warnings: BuildWarning[] = [];
  for (const p of d.pokemon) {
    for (const [slot, get] of ABILITY_SLOTS) {
      const name = get(p);
      if (!name) continue;
      const abilityId = abilityIds.get(normalizeName(name));
      if (abilityId === undefined) {
        warnings.push({ kind: 'unknown-ability', from: p._id, ref: name });
        continue;
      }
      (holders[abilityId] ??= []).push({ pokemonId: p._id, slot });
    }
  }
  return { holders, warnings };
}
