import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Suspense } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { useSave } from '../save/SaveContext';
import { defaultSaveStore } from '../save/store';
import { readSave } from '../test/save';
import { DeviceShell } from './DeviceShell';
import { page } from './page';

const snover = {
  _id: 'snover',
  Name: 'Snover',
  Ability1: 'Snow Warning',
  Ability2: '',
  HiddenAbility: '',
  EventAbilities: '',
} as unknown as PokemonRecord;

const BANNER = "Couldn't save. Your changes may be lost if you close this page.";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function AddButton() {
  const save = useSave();
  return (
    <>
      <button type="button" onClick={() => save.addPokemon(snover, 'Starter')}>
        Add
      </button>
      <p>{save.data.pokemon.length} Pokémon</p>
      {save.saveError && <p>Last save failed: {save.saveError.message}</p>}
    </>
  );
}

async function renderShell() {
  const router = createMemoryRouter([
    {
      path: '/',
      element: (
        <DeviceShell>
          <Suspense fallback={null}>
            <AddButton />
          </Suspense>
        </DeviceShell>
      ),
    },
  ]);
  await act(async () => {
    render(<RouterProvider router={router} />);
  });
}

/** A stand-in for BroadcastChannel: a message reaches every other channel of the same name. */
function fakeChannels() {
  return class FakeChannel {
    static open: FakeChannel[] = [];
    readonly posted: unknown[] = [];
    onmessage: ((event: MessageEvent) => void) | null = null;
    readonly name: string;
    constructor(name: string) {
      this.name = name;
      FakeChannel.open.push(this);
    }
    postMessage(data: unknown) {
      this.posted.push(data);
      for (const other of FakeChannel.open) {
        if (other !== this && other.name === this.name) other.onmessage?.({ data } as MessageEvent);
      }
    }
    close() {}
  };
}

const OTHER_TAB =
  "This save changed in another tab. Reload to see the changes. Changes made here aren't saved until you reload.";

describe('two open tabs', () => {
  it('each successful write is announced to other tabs', async () => {
    const Channel = fakeChannels();
    vi.stubGlobal('BroadcastChannel', Channel);
    await renderShell();
    await userEvent.click(await screen.findByRole('button', { name: 'Add' }));
    await waitFor(() => expect(Channel.open[0].posted).toHaveLength(1));
    expect(Channel.open[0].name).toBe('poketool-save');
    expect((await readSave()).pokemon).toHaveLength(1);
    // Our own announcement doesn't warn this tab.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('a save from another tab shows the reload banner and stops writes here', async () => {
    const Channel = fakeChannels();
    vi.stubGlobal('BroadcastChannel', Channel);
    const reload = vi.spyOn(page, 'reload').mockImplementation(() => {});
    await renderShell();
    await userEvent.click(await screen.findByRole('button', { name: 'Add' }));
    await waitFor(async () => expect((await readSave()).pokemon).toHaveLength(1));

    // Another tab saves.
    act(() => new Channel('poketool-save').postMessage({ type: 'saved' }));
    const banner = await screen.findByRole('alert');
    expect(banner).toHaveTextContent(OTHER_TAB);

    const save = vi.spyOn(defaultSaveStore(), 'save');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    // The edit shows here, but isn't written.
    expect(await screen.findByText('2 Pokémon')).toBeInTheDocument();
    await act(async () => {});
    expect(save).not.toHaveBeenCalled();
    expect((await readSave()).pokemon).toHaveLength(1);

    await userEvent.click(within(banner).getByRole('button', { name: 'Reload' }));
    expect(reload).toHaveBeenCalledOnce();
  });

  it('without BroadcastChannel saving still works', async () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    await renderShell();
    await userEvent.click(await screen.findByRole('button', { name: 'Add' }));
    await waitFor(async () => expect((await readSave()).pokemon).toHaveLength(1));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('save error banner', () => {
  it('shows when a save fails, until the next save works', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(defaultSaveStore(), 'save').mockRejectedValueOnce(new Error('Disk full'));
    const router = createMemoryRouter([
      {
        path: '/',
        element: (
          <DeviceShell>
            <Suspense fallback={null}>
              <AddButton />
            </Suspense>
          </DeviceShell>
        ),
      },
    ]);
    await act(async () => {
      render(<RouterProvider router={router} />);
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await userEvent.click(await screen.findByRole('button', { name: 'Add' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(BANNER);
    expect(screen.getByText('Last save failed: Disk full')).toBeInTheDocument();
    expect(logged).toHaveBeenCalledWith("Couldn't save your Pokémon.", expect.any(Error));

    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect((await readSave()).pokemon).toHaveLength(2);
    logged.mockRestore();
  });
});
