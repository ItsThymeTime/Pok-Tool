import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';

const tab = (name: string) =>
  within(screen.getByRole('navigation', { name: 'Pokédex sections' })).getByRole('link', {
    name,
  });

/** The device screen: the one scrolling area (the page itself has a set height). */
const deviceScreen = () => screen.getByRole('main');

function scrollScreen(top: number) {
  deviceScreen().scrollTop = top;
  fireEvent.scroll(deviceScreen());
}

describe('Dex navigation', () => {
  useFixtureData();

  it('opens a new page at the top of the screen', async () => {
    await renderApp('#/dex');
    await screen.findByRole('heading', { name: /\b11 entries\b/ });
    scrollScreen(400);
    await userEvent.click(screen.getByRole('link', { name: /Charcadet/ }));
    await screen.findByRole('heading', { level: 1, name: 'Charcadet' });
    expect(deviceScreen().scrollTop).toBe(0);
  });

  it('returns to the same spot in the list after Back', async () => {
    await renderApp('#/dex');
    await screen.findByRole('heading', { name: /\b11 entries\b/ });
    scrollScreen(300);
    await userEvent.click(screen.getByRole('link', { name: /Charcadet/ }));
    await screen.findByRole('heading', { level: 1, name: 'Charcadet' });
    window.history.back();
    await screen.findByLabelText('Search Pokémon');
    await waitFor(() => expect(deviceScreen().scrollTop).toBe(300));
  });

  it("doesn't jump when the search or filters change", async () => {
    await renderApp('#/dex');
    await screen.findByRole('heading', { name: /\b11 entries\b/ });
    scrollScreen(200);
    await userEvent.click(screen.getByRole('button', { name: 'Good starter' }));
    await screen.findByRole('heading', { name: /\b3 entries\b/ });
    expect(deviceScreen().scrollTop).toBe(200);
  });

  it('shows a new search from the top of the results', async () => {
    await renderApp('#/dex/moves');
    await screen.findByRole('heading', { name: /\b13 moves\b/ });
    scrollScreen(400);
    // The search bar stays on screen while scrolling, so you can search from anywhere.
    await userEvent.type(screen.getByLabelText('Search moves'), 'e');
    expect(deviceScreen().scrollTop).toBe(0);
  });

  it('clears the search box when the active tab resets the URL', async () => {
    await renderApp('#/dex?q=char');
    const input = await screen.findByLabelText('Search Pokémon');
    expect(input).toHaveValue('char');
    await userEvent.click(tab('Pokémon'));
    await waitFor(() => expect(screen.getByLabelText('Search Pokémon')).toHaveValue(''));
    expect(await screen.findByRole('heading', { name: /\b11 entries\b/ })).toBeInTheDocument();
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
