import { useCallback, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createSheet } from '../game/pokemonSheet';
import { createTrainer as newTrainer } from '../game/trainerSheet';
import { openSaveChannel } from './saveChannel';
import { askToKeepStorage } from './persist';
import { SaveContext, type SaveApi } from './SaveContext';
import { SaveLoadError } from './saveLoadError';
import { BOX_NAME_MAX_LENGTH } from '../box/limits';
import { firstFreeSlot, movePokemonTo } from './slots';
import type { SaveStore } from './store';
import { emptySave, saveSchema, type SaveData } from './types';

/**
 * One store's loaded save and its write queue. Kept outside React, so a render that
 * React throws away (or a remount) reuses the same load and never loses a write.
 */
interface Session {
  loaded: Promise<SaveData>;
  /** The latest save: null until it has loaded, and always if it can't be read. */
  latest(): SaveData | null;
  /** The latest save. Throws until it has loaded, and always if it can't be read. */
  current(): SaveData;
  /**
   * Make `next` the latest save and queue its write after the previous one.
   * Once another tab has written the save, nothing is written any more.
   */
  commit(next: SaveData): void;
  /** Why the last write failed; null once a write succeeds. */
  saveError(): Error | null;
  /** Whether loading failed in a way that loading again might fix (storage, not validation). */
  canRetryLoad(): boolean;
  /** Whether the save loaded but failed validation. */
  isBroken(): boolean;
  /** Whether another tab has written the save since this one loaded it. */
  changedElsewhere(): boolean;
  /** Calls `listener` when saveError or changedElsewhere changes; returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
}

const sessions = new WeakMap<SaveStore, Session>();

async function readStore(store: SaveStore): Promise<SaveData> {
  let raw: unknown;
  try {
    raw = await store.load();
  } catch (cause) {
    throw new SaveLoadError(true, cause);
  }
  if (raw === undefined) return emptySave();
  const parsed = saveSchema.safeParse(raw);
  // Never retried, and never written over.
  if (!parsed.success) throw new SaveLoadError(false, parsed.error, raw);
  return parsed.data;
}

/** A save from a file: its backup date is the file's, so nothing is waiting to be backed up. */
function importedSave({ backup: _, ...next }: SaveData, exportedAt?: string): SaveData {
  return { ...next, ...(exportedAt !== undefined && { backup: { exportedAt } }) };
}

function createSession(store: SaveStore): Session {
  let data: SaveData | null = null;
  let writes = Promise.resolve();
  let saveError: Error | null = null;
  let changedElsewhere = false;
  let canRetryLoad = false;
  let broken = false;
  let askedToKeep = false;
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of listeners) listener();
  };
  const setSaveError = (next: Error | null) => {
    if (next === saveError) return;
    saveError = next;
    notify();
  };
  // Writing now would overwrite the other tab's changes, so this tab stops writing.
  const channel = openSaveChannel(() => {
    if (changedElsewhere) return;
    changedElsewhere = true;
    notify();
  });
  const loaded = readStore(store);
  loaded.then(
    (save) => (data = save),
    // Shown by useSave(); only remember whether a retry could help.
    (error: unknown) => {
      canRetryLoad = error instanceof SaveLoadError && error.canRetry;
      broken = error instanceof SaveLoadError && !error.canRetry;
    },
  );
  return {
    loaded,
    latest: () => data,
    current() {
      // useSave() suspends or throws until the save has loaded, so a screen never gets here.
      if (!data) throw new Error('The save has not loaded');
      return data;
    },
    commit(next) {
      data = next;
      // Each write starts after the previous one finishes, so the last change is the one stored.
      // A failure is recorded for the banner, and the queue goes on with the next write.
      writes = writes
        .then(async () => {
          if (changedElsewhere) return;
          await store.save(next);
          channel?.announce();
          // Once there's something to lose. Asking earlier could prompt someone just reading the Dex.
          if (!askedToKeep) {
            askedToKeep = true;
            void askToKeepStorage();
          }
        })
        .then(
          () => setSaveError(null),
          (error: unknown) => {
            console.error("Couldn't save your Pokémon.", error);
            setSaveError(error instanceof Error ? error : new Error(String(error)));
          },
        );
    },
    saveError: () => saveError,
    canRetryLoad: () => canRetryLoad,
    isBroken: () => broken,
    changedElsewhere: () => changedElsewhere,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

function sessionFor(store: SaveStore): Session {
  let session = sessions.get(store);
  if (!session) {
    session = createSession(store);
    sessions.set(store, session);
  }
  return session;
}

/**
 * Loads the save once and writes every change back, one write at a time.
 * Doesn't suspend itself: only screens that call useSave() wait for the save.
 */
export function SaveProvider({ store, children }: { store: SaveStore; children: ReactNode }) {
  // Bumped to render again with a fresh session after a retry.
  const [, setLoadAttempt] = useState(0);
  const session = sessionFor(store);
  // Null until loaded (useSave() then uses the loaded save). A remount starts from the latest.
  const [data, setData] = useState(session.latest);

  const saveError = useSyncExternalStore(session.subscribe, session.saveError);
  const changedElsewhere = useSyncExternalStore(session.subscribe, session.changedElsewhere);

  const actions = useMemo<Omit<SaveApi, 'data' | 'saveError'>>(() => {
    const write = (next: SaveData) => {
      session.commit(next);
      setData(next);
    };
    /** Writes a change of the player's, and dates it if it's the first since the last backup. */
    const change = (next: SaveData) =>
      write({
        ...next,
        backup: { ...next.backup, changedAt: next.backup?.changedAt ?? new Date().toISOString() },
      });
    return {
      setOptions: (options) => change({ ...session.current(), options }),
      addPokemon: (species, rank) => {
        const save = session.current();
        const slot = firstFreeSlot(save.pokemon);
        if (!slot) return { ok: false, reason: 'full' };
        const uid = crypto.randomUUID();
        change({ ...save, pokemon: [...save.pokemon, createSheet(species, rank, uid, slot)] });
        return { ok: true, uid, slot };
      },
      updatePokemon: (uid, edit) => {
        const save = session.current();
        change({ ...save, pokemon: save.pokemon.map((p) => (p.uid === uid ? edit(p) : p)) });
      },
      updatePokemonWithTrainer: (uid, edit) => {
        const save = session.current();
        const sheet = save.pokemon.find((p) => p.uid === uid);
        if (!sheet) return;
        const result = edit(sheet, save.trainer);
        if (!result) return;
        change({
          ...save,
          pokemon: save.pokemon.map((p) => (p.uid === uid ? result.sheet : p)),
          ...(save.trainer && result.trainer ? { trainer: result.trainer } : {}),
        });
      },
      releasePokemon: (uid) => {
        const save = session.current();
        change({ ...save, pokemon: save.pokemon.filter((p) => p.uid !== uid) });
      },
      movePokemon: (uid, to) => {
        const save = session.current();
        const result = movePokemonTo(save.pokemon, uid, to);
        if (result.ok && result.pokemon !== save.pokemon)
          change({ ...save, pokemon: result.pokemon });
        return result;
      },
      renameBox: (box, name) => {
        const save = session.current();
        const boxNames = Array.from(
          { length: Math.max(save.boxNames?.length ?? 0, box + 1) },
          (_, i) => save.boxNames?.[i] ?? '',
        );
        boxNames[box] = name.trim().slice(0, BOX_NAME_MAX_LENGTH);
        change({ ...save, boxNames });
      },
      createTrainer: () => {
        const save = session.current();
        if (!save.trainer) change({ ...save, trainer: newTrainer() });
      },
      updateTrainer: (edit) => {
        const save = session.current();
        if (save.trainer) change({ ...save, trainer: edit(save.trainer) });
      },
      importPokemon: (sheet, { replace }) => {
        const save = session.current();
        const existing = save.pokemon.find((p) => p.uid === sheet.uid);
        if (existing && replace) {
          const { uid, slot } = existing;
          const pokemon = save.pokemon.map((p) => (p === existing ? { ...sheet, slot } : p));
          change({ ...save, pokemon });
          return { ok: true, uid, slot };
        }
        const slot = firstFreeSlot(save.pokemon);
        if (!slot) return { ok: false, reason: 'full' };
        const uid = existing ? crypto.randomUUID() : sheet.uid;
        change({ ...save, pokemon: [...save.pokemon, { ...sheet, uid, slot }] });
        return { ok: true, uid, slot };
      },
      importTrainer: (trainer) => change({ ...session.current(), trainer }),
      replaceSave: (next, exportedAt) => write(importedSave(next, exportedAt)),
      markExported: (at) => write({ ...session.current(), backup: { exportedAt: at } }),
      snoozeBackup: (until) => {
        const save = session.current();
        write({ ...save, backup: { ...save.backup, snoozedUntil: until } });
      },
    };
  }, [session]);

  /** After a storage failure, drop the failed session so the next render loads again. */
  const retryLoad = useCallback(() => {
    if (sessions.get(store)?.canRetryLoad()) {
      sessions.delete(store);
      setLoadAttempt((n) => n + 1);
    }
  }, [store]);

  /**
   * Writes a backup over a save that failed validation, then loads it in a fresh session.
   * Rejects, changing nothing, when the write fails or the save isn't one that failed validation.
   */
  const replaceBrokenSave = useCallback(
    async (next: SaveData, exportedAt: string) => {
      if (!sessions.get(store)?.isBroken()) throw new Error('The save is not broken');
      await store.save(importedSave(next, exportedAt));
      sessions.delete(store);
      setLoadAttempt((n) => n + 1);
    },
    [store],
  );

  const value = useMemo(
    () => ({
      loaded: session.loaded,
      data,
      saveError,
      changedElsewhere,
      actions,
      retryLoad,
      replaceBrokenSave,
    }),
    [session, data, saveError, changedElsewhere, actions, retryLoad, replaceBrokenSave],
  );
  return <SaveContext value={value}>{children}</SaveContext>;
}
