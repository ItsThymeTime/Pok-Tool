/** Types shared by the data build (scripts/) and the app. */
import type { Rank } from '../rules/ranks.ts';

/** One row of pokemon-index.json: what lists and search need. */
export interface PokemonSummary {
  /** Dataset `_id`: the unique key. */
  id: string;
  /** URL-safe file name for this Pokémon's detail file (without `.json`). */
  file: string;
  dexId: string;
  number: number;
  name: string;
  types: string[];
  suggestedRank: Rank;
  legendary: boolean;
  goodStarter: boolean;
  isMega: boolean;
  image: string;
}

export interface MoveLearner {
  pokemonId: string;
  rank: Rank;
}

export type AbilitySlot = 'ability1' | 'ability2' | 'hidden' | 'event';

export interface AbilityHolder {
  pokemonId: string;
  slot: AbilitySlot;
}

/** A dataset reference that couldn't be resolved. Reported, not fatal. */
export interface BuildWarning {
  kind: 'unknown-move' | 'unknown-ability' | 'unknown-evolution-target';
  /** `_id` of the record holding the reference. */
  from: string;
  /** The name as written in the dataset. */
  ref: string;
}
