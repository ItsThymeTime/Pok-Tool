import { act, render, waitFor } from '@testing-library/react';
import { Suspense } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet, type Slot } from '../game/pokemonSheet';
import { createTrainer } from '../game/trainerSheet';
import { BOX_COUNT, BOX_SLOTS, PARTY_SIZE } from '../rules';
import { useSave, type SaveApi } from './SaveContext';
import { SaveProvider } from './SaveProvider';
import { createMemoryStore, type SaveStore } from './store';
import { emptySave, type SaveData } from './types';

const snover = {
  _id: 'snover',
  Name: 'Snover',
  Ability1: 'Snow Warning',
  Ability2: '',
  HiddenAbility: '',
  EventAbilities: '',
} as unknown as PokemonRecord;

const party = (index: number): Slot => ({ area: 'party', index });
const sheet = (uid: string, slot: Slot, nickname = ''): PokemonSheet => ({
  ...createSheet(snover, 'Starter', uid, slot),
  nickname,
});
const portable = (uid: string, nickname = '') => {
  const { slot: _, ...data } = sheet(uid, party(0), nickname);
  return data;
};

const OLD = '2026-01-01T00:00:00.000Z';
const EXPORTED = '2026-12-16T19:30:00.000Z';

/** Renders a screen that hands its useSave() to the test, over a seeded store. */
async function openSave(initial: Partial<SaveData> = {}) {
  const memory = createMemoryStore({ ...emptySave(), ...initial });
  const store = { load: memory.load, save: vi.fn<SaveStore['save']>(memory.save) };
  const seen: { api: SaveApi | null } = { api: null };
  function Screen({ onSave }: { onSave(api: SaveApi): void }) {
    onSave(useSave());
    return null;
  }
  await act(async () => {
    render(
      <SaveProvider store={store}>
        <Suspense fallback={null}>
          <Screen onSave={(api) => (seen.api = api)} />
        </Suspense>
      </SaveProvider>,
    );
  });
  await waitFor(() => expect(seen.api).not.toBeNull());
  return {
    store,
    data: () => seen.api!.data,
    /** Runs a change and gives its result, once the screen shows it. */
    async run<T>(change: (api: SaveApi) => T): Promise<T> {
      let result!: T;
      await act(async () => {
        result = change(seen.api!);
      });
      return result;
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('importPokemon', () => {
  it('a new Pokémon keeps its uid and takes the first free slot', async () => {
    const save = await openSave({ pokemon: [sheet('a', party(0))] });
    const result = await save.run((api) => api.importPokemon(portable('b'), { replace: false }));
    expect(result).toEqual({ ok: true, uid: 'b', slot: party(1) });
    expect(save.data().pokemon.map((p) => [p.uid, p.slot])).toEqual([
      ['a', party(0)],
      ['b', party(1)],
    ]);
  });

  it('a copy gets its own uid', async () => {
    const save = await openSave({ pokemon: [sheet('a', party(0), 'Old')] });
    await save.run((api) => api.importPokemon(portable('a', 'New'), { replace: false }));
    const [first, copy] = save.data().pokemon;
    expect(first).toMatchObject({ uid: 'a', nickname: 'Old' });
    expect(copy.nickname).toBe('New');
    expect(copy.uid).not.toBe('a');
  });

  it('replace keeps the slot', async () => {
    const slot: Slot = { area: 'box', box: 1, index: 7 };
    const save = await openSave({ pokemon: [sheet('a', slot, 'Old')] });
    const result = await save.run((api) =>
      api.importPokemon(portable('a', 'New'), { replace: true }),
    );
    expect(result).toEqual({ ok: true, uid: 'a', slot });
    expect(save.data().pokemon).toEqual([sheet('a', slot, 'New')]);
  });

  it('a full Box adds nothing', async () => {
    const pokemon = Array.from({ length: PARTY_SIZE }, (_, i) => sheet(`p${i}`, party(i)));
    for (let box = 0; box < BOX_COUNT; box++) {
      for (let index = 0; index < BOX_SLOTS; index++) {
        pokemon.push(sheet(`b${box}-${index}`, { area: 'box', box, index }));
      }
    }
    const save = await openSave({ pokemon });
    const result = await save.run((api) => api.importPokemon(portable('x'), { replace: false }));
    expect(result).toEqual({ ok: false, reason: 'full' });
    expect(save.store.save).not.toHaveBeenCalled();
  });
});

describe('importing a trainer or a save', () => {
  it('importTrainer replaces the trainer and nothing else', async () => {
    const save = await openSave({
      pokemon: [sheet('a', party(0))],
      trainer: { ...createTrainer(), name: 'Gary' },
    });
    await save.run((api) => api.importTrainer({ ...createTrainer(), name: 'Ash' }));
    expect(save.data().trainer?.name).toBe('Ash');
    expect(save.data().pokemon).toHaveLength(1);
  });

  it('replaceSave replaces everything and counts as backed up', async () => {
    const save = await openSave({
      pokemon: [sheet('a', party(0))],
      trainer: createTrainer(),
      boxNames: ['Ice'],
      backup: { changedAt: OLD },
    });
    const next = { ...emptySave(), pokemon: [sheet('z', party(0))] };
    await save.run((api) => api.replaceSave(next, EXPORTED));
    expect(save.data()).toEqual({ ...next, backup: { exportedAt: EXPORTED } });
    await waitFor(async () => expect(await save.store.load()).toEqual(save.data()));
  });

  it('replaceSave without a date leaves no backup dates', async () => {
    const save = await openSave({ trainer: createTrainer(), backup: { exportedAt: OLD } });
    await save.run((api) => api.replaceSave(emptySave()));
    expect(save.data()).toEqual(emptySave());
  });
});

describe('backup dates', () => {
  it('the first change is dated, and later ones keep the date', async () => {
    const save = await openSave();
    await save.run((api) => api.createTrainer());
    const first = save.data().backup?.changedAt;
    expect(Date.now() - Date.parse(first!)).toBeLessThan(60_000);

    const dated = await openSave({ trainer: createTrainer(), backup: { changedAt: OLD } });
    await dated.run((api) => api.updateTrainer((t) => ({ ...t, name: 'Ash' })));
    expect(dated.data().backup).toEqual({ changedAt: OLD });
  });

  it('markExported clears the change date and any snooze', async () => {
    const save = await openSave({ backup: { changedAt: OLD, snoozedUntil: OLD } });
    await save.run((api) => api.markExported(EXPORTED));
    expect(save.data().backup).toEqual({ exportedAt: EXPORTED });
  });

  it('a change after an export is dated and keeps the export date', async () => {
    const save = await openSave({ backup: { exportedAt: OLD } });
    await save.run((api) => api.createTrainer());
    expect(save.data().backup).toEqual({ exportedAt: OLD, changedAt: expect.any(String) });
  });

  it('snoozeBackup keeps the other dates', async () => {
    const save = await openSave({ backup: { changedAt: OLD } });
    await save.run((api) => api.snoozeBackup(EXPORTED));
    expect(save.data().backup).toEqual({ changedAt: OLD, snoozedUntil: EXPORTED });
  });

  it('an action that writes nothing is not dated', async () => {
    const save = await openSave({ trainer: createTrainer() });
    await save.run((api) => api.createTrainer());
    expect(save.data()).not.toHaveProperty('backup');
    expect(save.store.save).not.toHaveBeenCalled();
  });
});

describe('asking to keep the storage', () => {
  it('asks once, after the first write', async () => {
    const persist = vi.fn(async () => true);
    vi.stubGlobal('navigator', { storage: { persisted: async () => false, persist } });
    const save = await openSave({ trainer: createTrainer() });
    expect(persist).not.toHaveBeenCalled();
    await save.run((api) => api.updateTrainer((t) => ({ ...t, name: 'Ash' })));
    await waitFor(() => expect(persist).toHaveBeenCalledTimes(1));
    await save.run((api) => api.updateTrainer((t) => ({ ...t, name: 'Gary' })));
    await waitFor(() => expect(save.store.save).toHaveBeenCalledTimes(2));
    expect(persist).toHaveBeenCalledTimes(1);
  });
});
