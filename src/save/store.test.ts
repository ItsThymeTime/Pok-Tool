import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { createIndexedDbStore, createMemoryStore } from './store';
import { emptySave } from './types';

describe('save stores', () => {
  it('IndexedDB store round-trips a save', async () => {
    const data = {
      ...emptySave(),
      options: { defense: 'vitality-insight', lethalDamage: true },
    } as const;
    await createIndexedDbStore('round-trip').save(data);
    expect(await createIndexedDbStore('round-trip').load()).toEqual(data);
  });

  it('load is undefined when nothing was saved', async () => {
    expect(await createIndexedDbStore('never-saved').load()).toBeUndefined();
  });

  it('IndexedDB store reopens after its connection is closed', async () => {
    // Keep each connection the store opens, so the test can close it underneath the store.
    const opened: IDBDatabase[] = [];
    const realOpen = indexedDB.open.bind(indexedDB);
    const open = vi.spyOn(indexedDB, 'open').mockImplementation((name, version) => {
      const request = realOpen(name, version);
      request.addEventListener('success', () => opened.push(request.result));
      return request;
    });
    const store = createIndexedDbStore('reopen');
    await store.save(emptySave());
    opened[0].close();
    const data = {
      ...emptySave(),
      options: { defense: 'vitality-insight', lethalDamage: true },
    } as const;
    await store.save(data);
    expect(await store.load()).toEqual(data);
    expect(open).toHaveBeenCalledTimes(2);
    open.mockRestore();
  });

  it('memory store returns what was saved', async () => {
    const store = createMemoryStore();
    expect(await store.load()).toBeUndefined();
    const data = {
      ...emptySave(),
      options: { defense: 'vitality-insight', lethalDamage: true },
    } as const;
    await store.save(data);
    expect(await store.load()).toEqual(data);
  });
});
