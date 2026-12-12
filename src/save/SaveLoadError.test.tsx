import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { defaultSaveStore } from './store';

describe('a save that can’t be opened', () => {
  useFixtureData();
  let logged: MockInstance;

  beforeEach(() => {
    // React logs errors that a boundary catches; keep the test output clean.
    logged = vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => logged.mockRestore());

  it('a storage failure has its own message, and Retry loads the save again', async () => {
    const store = defaultSaveStore();
    const load = vi.spyOn(store, 'load').mockRejectedValueOnce(new Error('IndexedDB broke'));
    const save = vi.spyOn(store, 'save');
    await renderApp('#/box');
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByRole('heading')).toHaveTextContent(
      "Your saved Pokémon couldn't be opened.",
    );
    expect(alert).not.toHaveTextContent('Pokédex data');
    expect(save).not.toHaveBeenCalled();

    await userEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText(/No Pokémon yet/)).toBeInTheDocument();
    expect(load).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it("an invalid save has its own message, no Retry, and isn't overwritten", async () => {
    const store = defaultSaveStore();
    vi.spyOn(store, 'load').mockResolvedValue({ version: 99 });
    const save = vi.spyOn(store, 'save');
    await renderApp('#/box');
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByRole('heading')).toHaveTextContent(
      "Your saved Pokémon couldn't be opened.",
    );
    expect(alert).toHaveTextContent('left as it is');
    expect(within(alert).queryByRole('button', { name: 'Retry' })).toBeNull();
    // Other screens can't write it either.
    await userEvent.click(screen.getByRole('link', { name: 'Options' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Your saved Pokémon couldn't be opened.",
    );
    expect(save).not.toHaveBeenCalled();
  });
});
