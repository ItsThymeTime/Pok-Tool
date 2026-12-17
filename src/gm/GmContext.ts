import { createContext, useContext } from 'react';
import { normalizeName } from '../data/normalize';
import type { PokemonSummary } from '../data/types';
import type { StatMode } from '../game/generatorBuild';
import type { PokemonSheet } from '../game/pokemonSheet';
import type { Rank } from '../rules';

/** The GM screen's inputs and its current generated Pokémon, held in memory for the session. */
export interface GmState {
  speciesQuery: string;
  rank: Rank | null;
  mode: StatMode;
  /** The generated Pokémon, as the GM has edited it. Never in the save until Send to Box. */
  sheet: PokemonSheet | null;
  /** The mode line of the last generation, e.g. "Random Pokémon · Rookie · Optimized". */
  label: string | null;
  /** Why the last Generate made nothing, or null. */
  notice: string | null;
  /** Whether the latest Generate is still loading data. */
  generating: boolean;
  setSpeciesQuery(q: string): void;
  setRank(r: Rank | null): void;
  setMode(m: StatMode): void;
  /** A new Pokémon from the current inputs, replacing the current one and any edits. */
  generate(): Promise<void>;
  /** Changes the generated Pokémon (never the save). */
  update(change: (s: PokemonSheet) => PokemonSheet): void;
}

export const GmContext = createContext<GmState | null>(null);

export function useGm(): GmState {
  const gm = useContext(GmContext);
  if (!gm) throw new Error('useGm() needs a <GmProvider> above it');
  return gm;
}

/**
 * What the Pokémon input names: null when it's blank (any Pokémon), the summary whose name
 * matches it exactly (ignoring case and accents), or undefined when nothing matches.
 */
export function matchSpecies(
  index: readonly PokemonSummary[],
  query: string,
): PokemonSummary | null | undefined {
  const wanted = normalizeName(query);
  if (wanted === '') return null;
  return index.find((s) => normalizeName(s.name) === wanted);
}
