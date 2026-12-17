import { createContext, use, useContext, useMemo } from 'react';
import type { PortablePokemon } from '../backup/file';
import type { PokemonRecord } from '../data/records';
import type { PokemonSheet, Slot } from '../game/pokemonSheet';
import type { TrainerSheet } from '../game/trainerSheet';
import type { Rank } from '../rules';
import type { MoveResult } from './slots';
import type { Options, SaveData } from './types';

export type AddResult = { ok: true; uid: string; slot: Slot } | { ok: false; reason: 'full' };

export type PokemonWithTrainerChange = (
  sheet: PokemonSheet,
  trainer: TrainerSheet | undefined,
) => { sheet: PokemonSheet; trainer?: TrainerSheet } | null;

export interface SaveApi {
  data: SaveData;
  /** Why the last write failed; null once a write succeeds. */
  saveError: Error | null;
  setOptions(next: Options): void;
  /** Puts a new Pokémon in the first free slot, or reports that every slot is full. */
  addPokemon(species: PokemonRecord, rank: Rank): AddResult;
  updatePokemon(uid: string, change: (sheet: PokemonSheet) => PokemonSheet): void;
  /**
   * Changes a Pokémon and the trainer in one write (Mega Evolving spends a Key Stone charge).
   * A null result writes nothing; an omitted trainer, or a save with none, leaves it as it is.
   */
  updatePokemonWithTrainer(uid: string, change: PokemonWithTrainerChange): void;
  releasePokemon(uid: string): void;
  /** Moves a Pokémon to a slot (see movePokemonTo); writes only when something moved. */
  movePokemon(uid: string, to: Slot): MoveResult;
  /** Names a box (trimmed and cut to length); a blank name brings back 'Box N'. */
  renameBox(box: number, name: string): void;
  /** Adds a new trainer when there's none; does nothing when there is one. */
  createTrainer(): void;
  /** Changes the trainer; does nothing when there's no trainer. */
  updateTrainer(change: (trainer: TrainerSheet) => TrainerSheet): void;
  /**
   * Adds a Pokémon from a file to the first free slot, with a new uid if its own is taken.
   * With `replace`, it takes the place of the Pokémon with its uid, if there is one.
   */
  importPokemon(sheet: PortablePokemon, options: { replace: boolean }): AddResult;
  /** Puts this trainer in the save, in place of any other. */
  importTrainer(trainer: TrainerSheet): void;
  /** Replaces the whole save. `exportedAt` is the date of the file it came from, if any. */
  replaceSave(next: SaveData, exportedAt?: string): void;
  /** Records a full export at this ISO date: everything is backed up. */
  markExported(at: string): void;
  /** Hides the backup reminder until this ISO date. */
  snoozeBackup(until: string): void;
}

export interface SaveContextValue {
  /** Resolves to the save as loaded; rejects when it can't be read. */
  loaded: Promise<SaveData>;
  /** The save after the latest change, or null while it's still as loaded. */
  data: SaveData | null;
  saveError: Error | null;
  /** Another tab wrote the save; this tab no longer writes. */
  changedElsewhere: boolean;
  actions: Omit<SaveApi, 'data' | 'saveError'>;
  /** Load the save again, if it failed in a way a retry can fix; otherwise does nothing. */
  retryLoad(): void;
  /**
   * Writes a full save from a backup file over a save that failed validation, then loads it.
   * Rejects, changing nothing, if the write fails.
   */
  replaceBrokenSave(next: SaveData, exportedAt: string): Promise<void>;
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
  const { saveError, actions } = save;
  return useMemo(() => ({ data, saveError, ...actions }), [data, saveError, actions]);
}

/**
 * Whether the last write failed, and whether another tab has written the save (so this one
 * stopped writing). Never suspends, so the shell can show it at any time.
 */
export function useSaveStatus(): { saveError: Error | null; changedElsewhere: boolean } {
  const save = useContext(SaveContext);
  if (!save) throw new Error('useSaveStatus() needs a <SaveProvider> above it');
  const { saveError, changedElsewhere } = save;
  return useMemo(() => ({ saveError, changedElsewhere }), [saveError, changedElsewhere]);
}

const noRetry = () => {};

/** Retry loading the save (a no-op when there's no SaveProvider, or a retry can't help). */
export function useRetrySaveLoad(): () => void {
  return useContext(SaveContext)?.retryLoad ?? noRetry;
}

/** Replaces a save that failed validation (see SaveContextValue); null without a SaveProvider. */
export function useReplaceBrokenSave(): SaveContextValue['replaceBrokenSave'] | null {
  return useContext(SaveContext)?.replaceBrokenSave ?? null;
}
