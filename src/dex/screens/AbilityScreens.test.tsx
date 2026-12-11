import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useFixtureData } from '../../test/fixtureData';
import { renderApp } from '../../test/renderApp';

const results = () => within(screen.getByRole('list', { name: 'Results' }));

describe('ability search', () => {
  useFixtureData();

  it('lists and searches abilities', async () => {
    await renderApp('#/dex/abilities');
    expect(await screen.findByRole('heading', { name: /Abilities/ })).toHaveTextContent(
      '14 abilities',
    );
    await userEvent.type(screen.getByLabelText('Search abilities'), 'aroma');
    await screen.findByRole('heading', { name: /\b2 abilities\b/ });
    expect(results().getByRole('link', { name: /Aroma Veil/ })).toHaveAttribute(
      'href',
      '#/dex/abilities/aroma-veil',
    );
    expect(results().getByRole('link', { name: /Lingering Aroma/ })).toBeInTheDocument();
    expect(window.location.hash).toContain('q=aroma');
  });
});

describe('ability page', () => {
  useFixtureData();

  it('marks Pokémon that have it as a hidden ability', async () => {
    await renderApp('#/dex/abilities/gluttony');
    expect(await screen.findByRole('heading', { level: 1, name: 'Gluttony' })).toBeInTheDocument();
    expect(screen.getByText(/This Pokemon can eat any type of food/)).toBeInTheDocument();
    const holders = within(screen.getByRole('region', { name: 'Pokémon with this ability' }));
    expect(holders.getByText('2 Pokémon')).toBeInTheDocument();
    for (const name of [/Oinkologne \(Female Form\)/, /Oinkologne \(Male Form\)/]) {
      expect(within(holders.getByRole('link', { name })).getByText('Hidden')).toBeInTheDocument();
    }
  });

  it('lists regular holders without tags', async () => {
    await renderApp('#/dex/abilities/flash-fire');
    const holders = within(
      await screen.findByRole('region', { name: 'Pokémon with this ability' }),
    );
    expect(holders.getByText('3 Pokémon')).toBeInTheDocument();
    expect(holders.getAllByRole('link')).toHaveLength(3);
    expect(holders.queryByText('Hidden')).toBeNull();
    expect(holders.queryByText('Event')).toBeNull();
  });

  it('explains an unknown ability', async () => {
    await renderApp('#/dex/abilities/nope');
    expect(await screen.findByRole('heading', { name: 'No entry found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to abilities' })).toHaveAttribute(
      'href',
      '#/dex/abilities',
    );
  });
});
