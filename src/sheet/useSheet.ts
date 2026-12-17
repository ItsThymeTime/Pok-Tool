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
import { bondStandings, type BondStanding } from '../game/bond';
import { deriveSheet, type PokemonSheet, type SheetDerived } from '../game/pokemonSheet';
import type { TrainerSheet } from '../game/trainerSheet';
import { useSave, type PokemonWithTrainerChange } from '../save/SaveContext';

/** A saved Pokémon with its species and derived values: what every sheet section gets. */
export interface SheetView {
  sheet: PokemonSheet;
  species: PokemonRecord;
  derived: SheetDerived;
  /** Saves a change to this Pokémon. `change` gets the latest saved sheet. */
  update(change: (sheet: PokemonSheet) => PokemonSheet): void;
  /** The save's trainer, if there is one. */
  trainer: TrainerSheet | undefined;
  /** Its Battle Bond level after the party cap; `derived.battleBond` is `bond.level`. */
  bond: BondStanding;
  /** Saves a change to this Pokémon and the trainer in one write. */
  updateWithTrainer(change: PokemonWithTrainerChange): void;
  /**
   * True for a Pokémon in the save; false for the GM's generated one, which hides the parts
   * that need the save (Evolve, the Battle form row).
   */
  saved: boolean;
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
  const { data, updatePokemon, updatePokemonWithTrainer } = useSave();
  const index = use(indexP);
  const sheet = data.pokemon.find((p) => p.uid === uid);
  if (!sheet) return { missing: 'pokemon' };
  const summary = index.find((s) => s.id === sheet.speciesId);
  if (!summary) return { missing: 'species', sheet };
  const species = use(loadPokemon(summary.file));
  const bond = bondStandings(data.pokemon, data.trainer?.battleBondLead ?? null)[uid];
  return {
    sheet,
    species,
    derived: { ...deriveSheet(sheet, species, data.options.defense), battleBond: bond.level },
    update: (change) => updatePokemon(uid, change),
    trainer: data.trainer,
    bond,
    updateWithTrainer: (change) => updatePokemonWithTrainer(uid, change),
    saved: true,
  };
}

/** The name shown for a Pokémon: its nickname, or its species. */
export function displayName(sheet: Pick<PokemonSheet, 'nickname' | 'speciesName'>): string {
  return sheet.nickname.trim() || sheet.speciesName;
}
