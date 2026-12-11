import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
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
