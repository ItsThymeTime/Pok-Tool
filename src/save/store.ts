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

/** A closed connection refuses new transactions with this error. */
function isClosedConnection(error: unknown): boolean {
  // By name: the DOMException can come from another realm, so instanceof isn't reliable.
  return (error as { name?: unknown } | null)?.name === 'InvalidStateError';
}

function readValue(conn: IDBDatabase): Promise<unknown> {
  return settle(conn.transaction(STORE_NAME).objectStore(STORE_NAME).get(SAVE_KEY));
}

function writeValue(conn: IDBDatabase, data: SaveData): Promise<void> {
  const tx = conn.transaction(STORE_NAME, 'readwrite');
  tx.objectStore(STORE_NAME).put(data, SAVE_KEY);
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

/** Keeps the save as one record: database `poketool`, object store `save`, key `current`. */
export function createIndexedDbStore(dbName = DB_NAME): SaveStore {
  let db: Promise<IDBDatabase> | undefined;
  const forget = () => (db = undefined);
  const open = (): Promise<IDBDatabase> => {
    if (!db) {
      const request = indexedDB.open(dbName, DB_VERSION);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
      db = settle(request).then((conn) => {
        // The browser can close a connection (storage cleared, for example): reopen next time.
        conn.onclose = forget;
        return conn;
      });
      // Try again next time instead of keeping a failed open.
      db.catch(forget);
    }
    return db;
  };
  /** Runs `op` on the cached connection. Any failure drops it, and a closed one is retried once. */
  const run = async <T>(op: (conn: IDBDatabase) => Promise<T>): Promise<T> => {
    try {
      return await op(await open());
    } catch (error) {
      forget();
      if (!isClosedConnection(error)) throw error;
      return op(await open());
    }
  };
  return {
    load: () => run(readValue),
    save: (data) => run((conn) => writeValue(conn, data)),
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
