import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { failNextFetch, useFixtureData } from '../../test/fixtureData';
import { renderApp } from '../../test/renderApp';

const results = () => within(screen.getByRole('list', { name: 'Results' }));

describe('Pokémon search screen', () => {
  useFixtureData();

  it('lists every Pokémon', async () => {
    await renderApp('#/dex');
    expect(await screen.findByRole('heading', { name: /Pokédex/ })).toHaveTextContent('11 entries');
    expect(results().getByRole('link', { name: /Charcadet/ })).toHaveAttribute(
      'href',
      '#/dex/pokemon/charcadet',
    );
  });

  it('searches as you type and keeps the query in the URL', async () => {
    await renderApp('#/dex');
    await userEvent.type(await screen.findByLabelText('Search Pokémon'), 'oink');
    await screen.findByRole('heading', { name: /\b2 entries\b/ });
    expect(
      results()
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual([
      expect.stringContaining('Oinkologne (Female Form)'),
      expect.stringContaining('Oinkologne (Male Form)'),
    ]);
    expect(window.location.hash).toContain('q=oink');
  });

  it('filters by type and good starter', async () => {
    await renderApp('#/dex');
    await userEvent.selectOptions(await screen.findByLabelText('Type'), 'Fire');
    await screen.findByRole('heading', { name: /\b3 entries\b/ });
    for (const name of [/Charcadet/, /Armarouge/, /Ceruledge/]) {
      expect(results().getByRole('link', { name })).toBeInTheDocument();
    }
    const starter = screen.getByRole('button', { name: 'Good starter' });
    await userEvent.click(starter);
    await screen.findByRole('heading', { name: /\b1 entry\b/ });
    expect(starter).toHaveAttribute('aria-pressed', 'true');
    expect(results().getByRole('link', { name: /Charcadet/ })).toBeInTheDocument();
  });

  it('restores search and filters from the URL', async () => {
    await renderApp('#/dex?q=snov&starter=1');
    expect(await screen.findByLabelText('Search Pokémon')).toHaveValue('snov');
    expect(await results().findByRole('link', { name: /Snover/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Good starter' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('says when nothing matches', async () => {
    await renderApp('#/dex?q=zzzz');
    expect(await screen.findByText('No Pokémon match.')).toBeInTheDocument();
  });

  it('shows Book sprites pinned to the dataset commit', async () => {
    const { container } = await renderApp('#/dex');
    await screen.findByRole('heading', { name: /\b11 entries\b/ });
    await waitFor(() =>
      expect(
        container.querySelector(
          'img[src="https://raw.githubusercontent.com/Pokerole-Software-Development/Pokerole-Data/testsha/images/BookSprites/charcadet.png"]',
        ),
      ).not.toBeNull(),
    );
  });

  it('recovers from a failed load with Retry', async () => {
    failNextFetch();
    await renderApp('#/dex');
    expect(await screen.findByText("Couldn't read the Pokédex data.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('heading', { name: /\b11 entries\b/ })).toBeInTheDocument();
  });

  it('has tabs for Pokémon, moves and abilities', async () => {
    await renderApp('#/dex');
    const tabs = within(await screen.findByRole('navigation', { name: 'Pokédex sections' }));
    expect(tabs.getByRole('link', { name: 'Pokémon' })).toHaveAttribute('aria-current', 'page');
    expect(tabs.getByRole('link', { name: 'Moves' })).toHaveAttribute('href', '#/dex/moves');
    expect(tabs.getByRole('link', { name: 'Abilities' })).toHaveAttribute(
      'href',
      '#/dex/abilities',
    );
  });
});
