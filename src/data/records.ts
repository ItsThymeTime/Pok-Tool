/** Shapes of the files `npm run build:data` writes to public/data/. */
import type { RawAbility, RawMove, RawPokemon } from '../../scripts/data/schemas.ts';
import type { BuildWarning, EvolutionFamily } from './types.ts';

/** pokemon/<file>.json: the dataset record plus its evolution family. */
export type PokemonRecord = RawPokemon & { familyId: string };

/** moves.json rows (the Foundry-only fields are stripped). */
export type MoveRecord = Omit<RawMove, 'Attributes' | 'AddedEffects'>;

export type AbilityRecord = RawAbility;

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
