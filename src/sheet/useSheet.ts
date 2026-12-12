import { use } from 'react';
import {
  loadEvolutions,
  loadItems,
  loadMoves,
  loadNatures,
  loadPokemon,
  loadPokemonIndex,
} from '../data/client';
import type { PokemonRecord } from '../data/records';
import { deriveSheet, type PokemonSheet, type SheetDerived } from '../game/pokemonSheet';
import { useSave } from '../save/SaveContext';

/** A saved Pokémon with its species and derived values: what every sheet section gets. */
export interface SheetView {
  sheet: PokemonSheet;
  species: PokemonRecord;
  derived: SheetDerived;
  /** Saves a change to this Pokémon. `change` gets the latest saved sheet. */
  update(change: (sheet: PokemonSheet) => PokemonSheet): void;
}

/** No Pokémon has this uid, or its species `_id` isn't in the dataset any more. */
export interface MissingSheet {
  missing: 'pokemon' | 'species';
  sheet?: PokemonSheet;
}

/** The sheet for `uid`. Suspends until the save, the species and the sheet's data have loaded. */
export function useSheet(uid: string): SheetView | MissingSheet {
  // Start every fetch the sheet needs at once.
  const indexP = loadPokemonIndex();
  loadItems();
  loadNatures();
  loadMoves();
  loadEvolutions();
  const { data, updatePokemon } = useSave();
  const index = use(indexP);
  const sheet = data.pokemon.find((p) => p.uid === uid);
  if (!sheet) return { missing: 'pokemon' };
  const summary = index.find((s) => s.id === sheet.speciesId);
  if (!summary) return { missing: 'species', sheet };
  const species = use(loadPokemon(summary.file));
  return {
    sheet,
    species,
    derived: deriveSheet(sheet, species, data.options.defense),
    update: (change) => updatePokemon(uid, change),
  };
}

/** The name shown for a Pokémon: its nickname, or its species. */
export function displayName(sheet: PokemonSheet): string {
  return sheet.nickname.trim() || sheet.speciesName;
}
