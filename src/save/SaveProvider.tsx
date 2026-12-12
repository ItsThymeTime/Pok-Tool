import { useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createSheet } from '../game/pokemonSheet';
import { openSaveChannel } from './saveChannel';
import { SaveContext, type SaveApi } from './SaveContext';
import { firstFreeSlot } from './slots';
import type { SaveStore } from './store';
import { emptySave, saveSchema, type SaveData } from './types';

const UNREADABLE = "Your saved Pokémon couldn't be read.";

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
    throw new Error(UNREADABLE, { cause });
  }
  if (raw === undefined) return emptySave();
  const parsed = saveSchema.safeParse(raw);
  if (!parsed.success) throw new Error(UNREADABLE, { cause: parsed.error });
  return parsed.data;
}

function createSession(store: SaveStore): Session {
  let data: SaveData | null = null;
  let writes = Promise.resolve();
  let saveError: Error | null = null;
  let changedElsewhere = false;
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
    // Shown by useSave(); nothing to do here.
    () => {},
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
  const session = sessionFor(store);
  // Null until loaded (useSave() then uses the loaded save). A remount starts from the latest.
  const [data, setData] = useState(session.latest);

  const saveError = useSyncExternalStore(session.subscribe, session.saveError);
  const changedElsewhere = useSyncExternalStore(session.subscribe, session.changedElsewhere);

  const actions = useMemo<Omit<SaveApi, 'data' | 'saveError'>>(() => {
    const change = (next: SaveData) => {
      session.commit(next);
      setData(next);
    };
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
      releasePokemon: (uid) => {
        const save = session.current();
        change({ ...save, pokemon: save.pokemon.filter((p) => p.uid !== uid) });
      },
    };
  }, [session]);

  const value = useMemo(
    () => ({ loaded: session.loaded, data, saveError, changedElsewhere, actions }),
    [session, data, saveError, changedElsewhere, actions],
  );
  return <SaveContext value={value}>{children}</SaveContext>;
}
