import { createContext, use, useContext, useMemo } from 'react';
import type { PokemonRecord } from '../data/records';
import type { PokemonSheet, Slot } from '../game/pokemonSheet';
import type { Rank } from '../rules';
import type { Options, SaveData } from './types';

export type AddResult = { ok: true; uid: string; slot: Slot } | { ok: false; reason: 'full' };

export interface SaveApi {
  data: SaveData;
  setOptions(next: Options): void;
  /** Puts a new Pokémon in the first free slot, or reports that every slot is full. */
  addPokemon(species: PokemonRecord, rank: Rank): AddResult;
  updatePokemon(uid: string, change: (sheet: PokemonSheet) => PokemonSheet): void;
  releasePokemon(uid: string): void;
}

export interface SaveContextValue {
  /** Resolves to the save as loaded; rejects when it can't be read. */
  loaded: Promise<SaveData>;
  /** The save after the latest change, or null while it's still as loaded. */
  data: SaveData | null;
  actions: Omit<SaveApi, 'data'>;
}

export const SaveContext = createContext<SaveContextValue | null>(null);

/**
 * The saved Pokémon and options. Suspends until the save has loaded, and throws
 * for the nearest error boundary when the save can't be read.
 */
export function useSave(): SaveApi {
  const save = useContext(SaveContext);
  if (!save) throw new Error('useSave() needs a <SaveProvider> above it');
  const loaded = use(save.loaded);
  const data = save.data ?? loaded;
  const { actions } = save;
  return useMemo(() => ({ data, ...actions }), [data, actions]);
}
