import type { SaveData } from './types';

/** Where the save document lives. `load` gives undefined when nothing has been saved. */
export interface SaveStore {
  load(): Promise<unknown>;
  save(data: SaveData): Promise<void>;
}

const DB_NAME = 'poketool';
const DB_VERSION = 1;
const STORE_NAME = 'save';
const SAVE_KEY = 'current';

/** Keeps the save in memory (tests, and browsers without IndexedDB). Values are copied in and out. */
export function createMemoryStore(initial?: SaveData): SaveStore {
  let value: unknown = initial === undefined ? undefined : structuredClone(initial);
  return {
    load: async () => (value === undefined ? undefined : structuredClone(value)),
    // Synchronous up to the returned promise, so a seeded value is there before the first render.
    save: async (data) => {
      value = structuredClone(data);
    },
  };
}

function settle<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Keeps the save as one record: database `poketool`, object store `save`, key `current`. */
export function createIndexedDbStore(dbName = DB_NAME): SaveStore {
  let db: Promise<IDBDatabase> | undefined;
  const open = (): Promise<IDBDatabase> => {
    if (!db) {
      const request = indexedDB.open(dbName, DB_VERSION);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
      db = settle(request);
      // Try again next time instead of keeping a failed open.
      db.catch(() => (db = undefined));
    }
    return db;
  };
  return {
    async load() {
      const conn = await open();
      return settle(conn.transaction(STORE_NAME).objectStore(STORE_NAME).get(SAVE_KEY));
    },
    async save(data) {
      const conn = await open();
      const tx = conn.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(data, SAVE_KEY);
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    },
  };
}

let shared: SaveStore | undefined;

/** The app's store, one shared instance: IndexedDB when the browser has it, else memory. */
export function defaultSaveStore(): SaveStore {
  shared ??=
    typeof globalThis.indexedDB === 'undefined' ? createMemoryStore() : createIndexedDbStore();
  return shared;
}

/** Forget the shared store, so the next test starts with an empty save. */
export function resetDefaultSaveStore(): void {
  shared = undefined;
}
