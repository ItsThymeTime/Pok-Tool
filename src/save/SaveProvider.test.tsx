import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Component, Suspense, useState, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet } from '../game/pokemonSheet';
import { createTrainer } from '../game/trainerSheet';
import { readSave } from '../test/save';
import { useSave } from './SaveContext';
import { SaveProvider } from './SaveProvider';
import { createMemoryStore, defaultSaveStore, type SaveStore } from './store';
import { emptySave, type SaveData } from './types';

const snover = {
  _id: 'snover',
  Name: 'Snover',
  Ability1: 'Snow Warning',
  Ability2: '',
  HiddenAbility: '',
  EventAbilities: '',
} as unknown as PokemonRecord;

class Catch extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    return this.state.error ? <p role="alert">{this.state.error.message}</p> : this.props.children;
  }
}

function Consumer() {
  const save = useSave();
  const [first] = save.data.pokemon;
  return (
    <div>
      <p>{save.data.pokemon.length} Pokémon</p>
      <button type="button" onClick={() => save.addPokemon(snover, 'Starter')}>
        Add
      </button>
      <button
        type="button"
        onClick={() => {
          save.updatePokemon(first.uid, (s) => ({ ...s, nickname: 'Frosty' }));
          save.updatePokemon(first.uid, (s) => ({ ...s, notes: 'Likes snow' }));
        }}
      >
        Edit twice
      </button>
    </div>
  );
}

async function renderWith(store: SaveStore) {
  await act(async () => {
    render(
      <SaveProvider store={store}>
        <Catch>
          <Suspense fallback={<p>Loading save…</p>}>
            <Consumer />
          </Suspense>
        </Catch>
      </SaveProvider>,
    );
  });
}

describe('SaveProvider', () => {
  it('adds a Pokémon and persists it', async () => {
    await renderWith(defaultSaveStore());
    await userEvent.click(await screen.findByRole('button', { name: 'Add' }));
    expect(await screen.findByText('1 Pokémon')).toBeInTheDocument();
    await waitFor(async () => expect((await readSave()).pokemon).toHaveLength(1));
    const [saved] = (await readSave()).pokemon;
    expect(saved).toMatchObject({ speciesId: 'snover', slot: { area: 'party', index: 0 } });
  });

  it('an invalid save is reported and never overwritten', async () => {
    // React logs errors that a boundary catches; keep the test output clean.
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = { load: async () => ({ version: 99 }), save: vi.fn() };
    await renderWith(store);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Your saved Pokémon couldn't be opened.",
    );
    expect(store.save).not.toHaveBeenCalled();
    logged.mockRestore();
  });

  it('saves keep the order of changes', async () => {
    const memory = createMemoryStore();
    let writing = 0;
    let overlapped = false;
    const gates: (() => void)[] = [];
    // Each write waits until the test lets it finish.
    const store: SaveStore = {
      load: () => memory.load(),
      save: async (data: SaveData) => {
        writing++;
        if (writing > 1) overlapped = true;
        await new Promise<void>((resolve) => gates.push(resolve));
        await memory.save(data);
        writing--;
      },
    };
    await renderWith(store);
    await userEvent.click(await screen.findByRole('button', { name: 'Add' }));
    await waitFor(() => expect(gates).toHaveLength(1));
    await userEvent.click(screen.getByRole('button', { name: 'Edit twice' }));
    // Only the first write has started; the edits wait their turn.
    expect(gates).toHaveLength(1);
    for (let n = 0; n < 3; n++) {
      await waitFor(() => expect(gates.length).toBeGreaterThan(n));
      gates[n]();
    }
    await waitFor(async () =>
      expect((await memory.load()) as SaveData).toMatchObject({
        pokemon: [{ nickname: 'Frosty', notes: 'Likes snow' }],
      }),
    );
    expect(overlapped).toBe(false);
    expect(gates).toHaveLength(3);
  });
});

function TrainerConsumer() {
  const save = useSave();
  return (
    <div>
      <p>{save.data.trainer ? `Trainer ${save.data.trainer.name || 'unnamed'}` : 'No trainer'}</p>
      <button type="button" onClick={() => save.createTrainer()}>
        Create
      </button>
      <button type="button" onClick={() => save.updateTrainer((t) => ({ ...t, name: 'Ash' }))}>
        Name
      </button>
    </div>
  );
}

async function renderTrainer(store: SaveStore) {
  await act(async () => {
    render(
      <SaveProvider store={store}>
        <Suspense fallback={<p>Loading save…</p>}>
          <TrainerConsumer />
        </Suspense>
      </SaveProvider>,
    );
  });
}

describe('SaveProvider: the trainer', () => {
  it('a save without a trainer loads and stays without one', async () => {
    const memory = createMemoryStore();
    await memory.save(emptySave());
    const store: SaveStore = { load: () => memory.load(), save: vi.fn() };
    await renderTrainer(store);
    expect(await screen.findByText('No trainer')).toBeInTheDocument();
    // Updating a missing trainer does nothing, and nothing is written.
    await userEvent.click(screen.getByRole('button', { name: 'Name' }));
    expect(screen.getByText('No trainer')).toBeInTheDocument();
    expect(store.save).not.toHaveBeenCalled();
  });

  it('createTrainer then updateTrainer persists', async () => {
    await renderTrainer(defaultSaveStore());
    await userEvent.click(await screen.findByRole('button', { name: 'Create' }));
    await userEvent.click(screen.getByRole('button', { name: 'Name' }));
    expect(await screen.findByText('Trainer Ash')).toBeInTheDocument();
    await waitFor(async () => expect((await readSave()).trainer?.name).toBe('Ash'));
    expect((await readSave()).trainer?.rank).toBe('Rookie');
  });

  it('createTrainer twice keeps the first trainer', async () => {
    await renderTrainer(defaultSaveStore());
    await userEvent.click(await screen.findByRole('button', { name: 'Create' }));
    await userEvent.click(screen.getByRole('button', { name: 'Name' }));
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(await screen.findByText('Trainer Ash')).toBeInTheDocument();
    await waitFor(async () => expect((await readSave()).trainer?.name).toBe('Ash'));
  });
});

function BothConsumer({ result }: { result: 'both' | 'null' }) {
  const save = useSave();
  const [first] = save.data.pokemon;
  return (
    <button
      type="button"
      onClick={() =>
        save.updatePokemonWithTrainer(first.uid, (s, t) =>
          result === 'null' || !t
            ? null
            : { sheet: { ...s, nickname: 'Frosty' }, trainer: { ...t, name: 'Ash' } },
        )
      }
    >
      Both
    </button>
  );
}

async function renderBoth(store: SaveStore, result: 'both' | 'null') {
  await act(async () => {
    render(
      <SaveProvider store={store}>
        <Suspense fallback={<p>Loading save…</p>}>
          <BothConsumer result={result} />
        </Suspense>
      </SaveProvider>,
    );
  });
}

describe('SaveProvider: updatePokemonWithTrainer', () => {
  const seeded = () => ({
    ...emptySave(),
    pokemon: [createSheet(snover, 'Starter', 'u1', { area: 'party', index: 0 })],
    trainer: createTrainer(),
  });

  it('writes both in one change', async () => {
    const memory = createMemoryStore();
    await memory.save(seeded());
    const save = vi.fn((data: SaveData) => memory.save(data));
    await renderBoth({ load: () => memory.load(), save }, 'both');
    await userEvent.click(await screen.findByRole('button', { name: 'Both' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    const written = save.mock.calls[0][0];
    expect(written.pokemon[0].nickname).toBe('Frosty');
    expect(written.trainer?.name).toBe('Ash');
  });

  it('a null change writes nothing', async () => {
    const memory = createMemoryStore();
    await memory.save(seeded());
    const save = vi.fn((data: SaveData) => memory.save(data));
    await renderBoth({ load: () => memory.load(), save }, 'null');
    await userEvent.click(await screen.findByRole('button', { name: 'Both' }));
    expect(save).not.toHaveBeenCalled();
  });
});

function BoxConsumer() {
  const save = useSave();
  const [result, setResult] = useState('');
  return (
    <div>
      <p>{result}</p>
      <button
        type="button"
        onClick={() => {
          const r = save.movePokemon('box', { area: 'party', index: 6 });
          setResult(r.ok ? 'moved' : r.reason);
        }}
      >
        Join party
      </button>
      <button
        type="button"
        onClick={() => {
          const r = save.movePokemon('u0', { area: 'box', box: 1, index: 3 });
          setResult(r.ok ? 'moved' : r.reason);
        }}
      >
        To box
      </button>
      <button type="button" onClick={() => save.renameBox(1, '  Fire types  ')}>
        Rename
      </button>
    </div>
  );
}

async function renderBox(store: SaveStore) {
  await act(async () => {
    render(
      <SaveProvider store={store}>
        <Suspense fallback={<p>Loading save…</p>}>
          <BoxConsumer />
        </Suspense>
      </SaveProvider>,
    );
  });
}

describe('SaveProvider: the box', () => {
  const seeded = (partySize: number) => ({
    ...emptySave(),
    pokemon: [
      ...Array.from({ length: partySize }, (_, index) =>
        createSheet(snover, 'Starter', `u${index}`, { area: 'party', index }),
      ),
      createSheet(snover, 'Starter', 'box', { area: 'box', box: 0, index: 0 }),
    ],
  });

  it('movePokemon writes the move', async () => {
    const memory = createMemoryStore();
    await memory.save(seeded(2));
    const save = vi.fn((data: SaveData) => memory.save(data));
    await renderBox({ load: () => memory.load(), save });
    await userEvent.click(await screen.findByRole('button', { name: 'To box' }));
    expect(await screen.findByText('moved')).toBeInTheDocument();
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    const written = save.mock.calls[0][0];
    expect(written.pokemon.find((p) => p.uid === 'u0')?.slot).toEqual({
      area: 'box',
      box: 1,
      index: 3,
    });
    expect(written.pokemon.find((p) => p.uid === 'u1')?.slot).toEqual({ area: 'party', index: 0 });
  });

  it('a refused move writes nothing', async () => {
    const memory = createMemoryStore();
    await memory.save(seeded(6));
    const save = vi.fn((data: SaveData) => memory.save(data));
    await renderBox({ load: () => memory.load(), save });
    await userEvent.click(await screen.findByRole('button', { name: 'Join party' }));
    expect(await screen.findByText('party-full')).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
  });

  it('renameBox trims and stores the name', async () => {
    const memory = createMemoryStore();
    await memory.save(seeded(1));
    await renderBox(memory);
    await userEvent.click(await screen.findByRole('button', { name: 'Rename' }));
    await waitFor(async () =>
      expect((await memory.load()) as SaveData).toMatchObject({ boxNames: ['', 'Fire types'] }),
    );
  });
});
