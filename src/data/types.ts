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
  /**
   * The lowest rank it learns a move at (counting only moves in the dataset), or null when it
   * learns none. The generator never rolls a lower rank below its suggested one (Colton, 2026-12-17).
   */
  firstMoveRank: Rank | null;
}

/**
 * The move `Attributes` the build keeps in moves.json: the ones one-tap move rolls use.
 * `AccuracyReduction` is "Low Accuracy N". It's usually negative, but a few records give it
 * as a positive number (Head Smash 2), so its size is what counts.
 */
export interface MoveRollTags {
  AccuracyReduction?: number;
  NeverMiss?: true;
  AlwaysCrit?: true;
  IgnoreDefenses?: true;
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
  kind:
    | 'unknown-move'
    | 'unknown-ability'
    | 'unknown-evolution-target'
    /** The two Pokémon describe the same evolution differently; the evolving Pokémon's record is used. */
    | 'conflicting-evolution'
    /** A Pokémon lists itself as its own evolution; the link is dropped. */
    | 'self-evolution'
    /** A dataset fix no longer applies; remove it from `scripts/data/fixes.ts`. */
    | 'stale-fix';
  /** `_id` of the record holding the reference. */
  from: string;
  /** The name as written in the dataset. */
  ref: string;
}

/** One evolution step between two Pokémon (by `_id`). */
export interface EvolutionEdge {
  from: string;
  to: string;
  kind: string;
  speed?: string;
  item?: string;
  stat?: string;
  value?: string;
  special?: string;
  /** Any other evolution details the dataset gives (e.g. Region, Stone, Move, Gender, Game). */
  extra?: Record<string, string>;
}

/** Every Pokémon connected by evolution (megas included), with the steps between them. */
export interface EvolutionFamily {
  id: string;
  roots: string[];
  members: string[];
  edges: EvolutionEdge[];
}
