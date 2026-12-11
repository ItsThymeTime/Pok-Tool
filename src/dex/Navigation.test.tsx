import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';

const tab = (name: string) =>
  within(screen.getByRole('navigation', { name: 'Pokédex sections' })).getByRole('link', {
    name,
  });

describe('Dex navigation', () => {
  useFixtureData();
  afterEach(() => vi.restoreAllMocks());

  it('opens a new page at the top', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    await renderApp('#/dex');
    await screen.findByRole('heading', { name: /11 entries/ });
    scrollTo.mockClear();
    await userEvent.click(screen.getByRole('link', { name: /Charcadet/ }));
    await screen.findByRole('heading', { level: 1, name: 'Charcadet' });
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('clears the search box when the active tab resets the URL', async () => {
    await renderApp('#/dex?q=char');
    const input = await screen.findByLabelText('Search Pokémon');
    expect(input).toHaveValue('char');
    await userEvent.click(tab('Pokémon'));
    await waitFor(() => expect(screen.getByLabelText('Search Pokémon')).toHaveValue(''));
    expect(await screen.findByRole('heading', { name: /11 entries/ })).toBeInTheDocument();
  });

  it('shows the URL search again after Back', async () => {
    await renderApp('#/dex?q=char');
    await screen.findByLabelText('Search Pokémon');
    await userEvent.click(tab('Pokémon'));
    await waitFor(() => expect(screen.getByLabelText('Search Pokémon')).toHaveValue(''));
    await userEvent.type(screen.getByLabelText('Search Pokémon'), 'snov');
    window.history.back();
    await waitFor(() => expect(screen.getByLabelText('Search Pokémon')).toHaveValue('char'));
    expect(window.location.hash).toContain('q=char');
  });

  it('keeps typing smooth: own edits never reset the box', async () => {
    await renderApp('#/dex');
    await userEvent.type(await screen.findByLabelText('Search Pokémon'), 'charc');
    expect(screen.getByLabelText('Search Pokémon')).toHaveValue('charc');
    expect(await screen.findByRole('heading', { name: /\b1 entry\b/ })).toBeInTheDocument();
  });
});
