import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet, type Slot } from '../game/pokemonSheet';
import { BOX_COUNT, BOX_SLOTS, PARTY_SIZE } from '../rules';
import { readSave } from '../test/save';
import { seedSave } from '../test/save';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readFileSync } from 'node:fs';
import { vi } from 'vitest';
import { defaultSaveStore } from '../save/store';

function fullSheets(species: PokemonRecord): PokemonSheet[] {
  const slots: Slot[] = [];
  for (let index = 0; index < PARTY_SIZE; index++) slots.push({ area: 'party', index });
  for (let box = 0; box < BOX_COUNT; box++) {
    for (let index = 0; index < BOX_SLOTS; index++) slots.push({ area: 'box', box, index });
  }
  return slots.map((slot, i) => createSheet(species, 'Starter', `u${i}`, slot));
}

describe('Add to Box and the Box list', () => {
  const data = useFixtureData();
  const species = (file: string) =>
    JSON.parse(readFileSync(`${data.outDir}/pokemon/${file}.json`, 'utf8')) as PokemonRecord;

  it('Add to Box puts Snover in the party', async () => {
    await renderApp('#/dex/pokemon/snover');
    await userEvent.click(await screen.findByRole('button', { name: 'Add to Box' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByText('Added Snover to your Party.')).toBeInTheDocument();
    await waitFor(async () => expect((await readSave()).pokemon).toHaveLength(1));
    await userEvent.click(screen.getByRole('link', { name: 'Open sheet' }));
    expect(window.location.hash).toMatch(/^#\/box\/pokemon\//);
    await userEvent.click(screen.getByRole('link', { name: 'Box' }));
    const party = within(await screen.findByRole('region', { name: 'Party' }));
    expect(party.getByText('Snover')).toBeInTheDocument();
  });

  it('the rank picker defaults to the suggested rank', async () => {
    await renderApp('#/dex/pokemon/abomasnow');
    await userEvent.click(await screen.findByRole('button', { name: 'Add to Box' }));
    expect(screen.getByRole('combobox', { name: 'Rank' })).toHaveValue('Expert');
  });

  it('saves the chosen rank and species', async () => {
    await renderApp('#/dex/pokemon/abomasnow');
    await userEvent.click(await screen.findByRole('button', { name: 'Add to Box' }));
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Rank' }), 'Rookie');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(async () => {
      const [saved] = (await readSave()).pokemon;
      expect(saved.rank).toBe('Rookie');
      expect(saved.speciesId).toBe('abomasnow');
    });
  });

  it('the Dex entry still shows while the save is loading', async () => {
    vi.spyOn(defaultSaveStore(), 'load').mockImplementation(() => new Promise(() => {}));
    await renderApp('#/dex/pokemon/snover');
    expect(await screen.findByRole('heading', { level: 1, name: 'Snover' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add to Box' })).toBeNull();
  });

  it('the Dex entry still shows when the save is unreadable', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(defaultSaveStore(), 'load').mockResolvedValue({ version: 99 });
    await renderApp('#/dex/pokemon/snover');
    expect(await screen.findByRole('heading', { level: 1, name: 'Snover' })).toBeInTheDocument();
    expect(await screen.findByText("Your Box can't be opened right now.")).toBeInTheDocument();
  });

  it('Add to Box names a renamed box', async () => {
    const party = fullSheets(species('snover')).slice(0, PARTY_SIZE);
    seedSave({ pokemon: party, boxNames: ['Fire types'] });
    await renderApp('#/dex/pokemon/snover');
    await userEvent.click(await screen.findByRole('button', { name: 'Add to Box' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByText('Added Snover to your Fire types.')).toBeInTheDocument();
  });

  it('a full Box says so', async () => {
    seedSave({ pokemon: fullSheets(species('snover')) });
    await renderApp('#/dex/pokemon/snover');
    await userEvent.click(await screen.findByRole('button', { name: 'Add to Box' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByText('Your party and all 3 boxes are full.')).toBeInTheDocument();
  });

  it('the Box links each Pokémon to its sheet', async () => {
    const sheet = createSheet(species('snover'), 'Starter', 'abc', {
      area: 'box',
      box: 1,
      index: 0,
    });
    seedSave({ pokemon: [{ ...sheet, nickname: 'Frosty' }] });
    await renderApp('#/box');
    const box = within(await screen.findByRole('region', { name: 'Box 2' }));
    const link = box.getByRole('link', { name: /Frosty/ });
    expect(link).toHaveAttribute('href', '#/box/pokemon/abc');
    expect(box.getByText(/HP \d+\/\d+/)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Box 1' })).toBeNull();
  });

  it('shows the saved name and HP "?" when the species is missing', async () => {
    const sheet = createSheet(species('snover'), 'Starter', 'gone', { area: 'party', index: 0 });
    seedSave({ pokemon: [{ ...sheet, speciesId: 'nope', speciesName: 'Oldmon' }] });
    await renderApp('#/box');
    expect(await screen.findByText('Oldmon')).toBeInTheDocument();
    expect(screen.getByText('HP ?')).toBeInTheDocument();
  });

  it('the empty Box points to the Pokédex', async () => {
    await renderApp('#/box');
    expect(await screen.findByText(/No Pokémon yet\. Add one from the/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pokédex' })).toHaveAttribute('href', '#/dex');
  });

  it('Add to Box is hidden on a Mega entry', async () => {
    await renderApp('#/dex/pokemon/abomasnow-mega-form');
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add to Box' })).toBeNull();
  });
});
