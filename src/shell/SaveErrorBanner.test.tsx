import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Suspense } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { useSave } from '../save/SaveContext';
import { defaultSaveStore } from '../save/store';
import { readSave } from '../test/save';
import { DeviceShell } from './DeviceShell';

const snover = {
  _id: 'snover',
  Name: 'Snover',
  Ability1: 'Snow Warning',
  Ability2: '',
  HiddenAbility: '',
  EventAbilities: '',
} as unknown as PokemonRecord;

const BANNER = "Couldn't save. Your changes may be lost if you close this page.";

function AddButton() {
  const save = useSave();
  return (
    <>
      <button type="button" onClick={() => save.addPokemon(snover, 'Starter')}>
        Add
      </button>
      {save.saveError && <p>Last save failed: {save.saveError.message}</p>}
    </>
  );
}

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
