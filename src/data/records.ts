/** Shapes of the files `npm run build:data` writes to public/data/. */
import type {
  RawAbility,
  RawItem,
  RawMove,
  RawNature,
  RawPokemon,
} from '../../scripts/data/schemas.ts';
import type { BuildWarning, EvolutionFamily } from './types.ts';

/** pokemon/<file>.json: the dataset record plus its evolution family. */
export type PokemonRecord = RawPokemon & { familyId: string };

/**
 * moves.json rows. The build strips the Foundry-only `Attributes`/`AddedEffects`
 * (optional in RawMove; `Omit` would erase the field types of a loose object).
 */
export type MoveRecord = RawMove;

export type AbilityRecord = RawAbility;

export type ItemRecord = RawItem;

export type NatureRecord = RawNature;

export interface DataMeta {
  datasetSha: string;
  builtAt: string;
  counts: Record<string, number>;
  warnings: BuildWarning[];
}

export interface EvolutionsFile {
  families: EvolutionFamily[];
  /** Pokémon `_id` → family id. */
  familyOf: Record<string, string>;
}

/** One raw entry of a Pokémon's `Evolutions` list. */
export type { RawEvolution as EvolutionRecord } from '../../scripts/data/schemas.ts';
