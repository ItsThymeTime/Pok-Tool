import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet, type Slot } from '../game/pokemonSheet';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { seedSave } from '../test/save';

describe('searching the Box', () => {
  const data = useFixtureData();
  const species = (file: string) =>
    JSON.parse(readFileSync(`${data.outDir}/pokemon/${file}.json`, 'utf8')) as PokemonRecord;
  const mon = (file: string, uid: string, nickname: string, slot: Slot): PokemonSheet => ({
    ...createSheet(species(file), 'Starter', uid, slot),
    nickname,
  });
  const seeded = () =>
    seedSave({
      pokemon: [
        mon('snover', 'f', 'Frosty', { area: 'box', box: 1, index: 4 }),
        mon('flabebe', 'p', '', { area: 'party', index: 0 }),
        mon('snover', 's', '', { area: 'box', box: 0, index: 0 }),
      ],
      boxNames: ['', 'Fire types'],
    });
  const openSearch = async () => {
    await userEvent.click(await screen.findByRole('button', { name: 'Search' }));
    return screen.getByRole('searchbox', { name: 'Search your Pokémon' });
  };
  const results = () => within(screen.getByRole('list', { name: 'Search results' }));

  it('search finds by nickname and species, accents ignored', async () => {
    seeded();
    await renderApp('#/box');
    const input = await openSearch();
    expect(screen.getByRole('button', { name: 'Search' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('list', { name: 'Search results' })).toBeNull();
    await userEvent.type(input, 'flabe');
    expect(
      results()
        .getAllByRole('button')
        .map((b) => b.getAttribute('aria-label')),
    ).toEqual(['Flabébé, Starter, Party']);
    await userEvent.clear(input);
    await userEvent.type(input, 'frost');
    expect(results().getAllByRole('button')).toHaveLength(1);
    await userEvent.clear(input);
    await userEvent.type(input, 'SNOVER');
    // Party first, then the boxes in order: Box 1's Snover, then Frosty (a Snover) in Box 2.
    expect(
      results()
        .getAllByRole('button')
        .map((b) => b.getAttribute('aria-label')),
    ).toEqual(['Snover, Starter, Box 1', 'Frosty, Starter, Fire types']);
  });

  it('choosing a result opens its box and selects it', async () => {
    seeded();
    await renderApp('#/box');
    await userEvent.type(await openSearch(), 'frosty');
    await userEvent.click(results().getByRole('button', { name: 'Frosty, Starter, Fire types' }));
    expect(await screen.findByRole('region', { name: 'Fire types' })).toBeInTheDocument();
    expect(window.location.hash).toContain('box=2');
    expect(
      within(screen.getByRole('region', { name: 'Selected' })).getByText('Frosty · Starter'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('searchbox', { name: 'Search your Pokémon' })).toBeNull();
  });

  it('a party result leaves the box alone', async () => {
    seeded();
    await renderApp('#/box?box=3');
    await userEvent.type(await openSearch(), 'flab');
    await userEvent.click(results().getByRole('button', { name: 'Flabébé, Starter, Party' }));
    expect(screen.getByRole('region', { name: 'Box 3' })).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Selected' })).getByText('Flabébé · Starter'),
    ).toBeInTheDocument();
  });

  it('no match says so', async () => {
    seeded();
    await renderApp('#/box');
    await userEvent.type(await openSearch(), 'pikachu');
    expect(screen.getByText('No Pokémon match.')).toBeInTheDocument();
  });

  it('pressing Search again closes it and clears the query', async () => {
    seeded();
    await renderApp('#/box');
    await userEvent.type(await openSearch(), 'frost');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(screen.queryByRole('searchbox', { name: 'Search your Pokémon' })).toBeNull();
    expect(await openSearch()).toHaveValue('');
  });
});
