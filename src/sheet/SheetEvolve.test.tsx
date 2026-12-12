import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet } from '../game/pokemonSheet';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';

const UID = 'mon1';
const SHEET = `#/box/pokemon/${UID}`;

describe('evolving from the sheet', () => {
  const data = useFixtureData();

  function seed(file: string, changes: Partial<PokemonSheet> = {}) {
    const species = JSON.parse(
      readFileSync(`${data.outDir}/pokemon/${file}.json`, 'utf8'),
    ) as PokemonRecord;
    const sheet = createSheet(species, 'Rookie', UID, { area: 'party', index: 0 });
    seedSave({ pokemon: [{ ...sheet, ...changes }] });
  }

  it('no Evolve button without enough Training Points', async () => {
    seed('snover', { trainingPoints: 29 });
    await renderApp(SHEET);
    await screen.findByText('HP 5/5');
    expect(screen.queryByRole('button', { name: 'Evolve' })).toBeNull();
  });

  it('Snover evolves into Abomasnow for 30', async () => {
    seed('snover', { trainingPoints: 42 });
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'Evolve' }));
    const dialog = await screen.findByRole('dialog', { name: 'Evolve' });
    expect(
      within(dialog).getByText(
        'Evolve into Abomasnow? This spends 30 Training Points (you have 42).',
      ),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText('Snover evolved into Abomasnow!')).toBeInTheDocument();
    await waitFor(async () => {
      const saved = (await readSave()).pokemon[0];
      expect(saved.speciesId).toBe('abomasnow');
      expect(saved.trainingPoints).toBe(12);
    });
    expect(screen.queryByRole('dialog', { name: 'Evolve' })).toBeNull();
  });

  it('Cancel closes the panel without changes', async () => {
    seed('snover', { trainingPoints: 42 });
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'Evolve' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog', { name: 'Evolve' })).toBeNull();
    expect((await readSave()).pokemon[0].speciesId).toBe('snover');
  });

  it('Charcadet shows both evolutions, each with its requirement, for 0 points', async () => {
    seed('charcadet', { ability: 'Flash Fire' });
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'Evolve' }));
    const dialog = await screen.findByRole('dialog', { name: 'Evolve' });
    expect(within(dialog).getAllByRole('radio')).toHaveLength(2);
    expect(within(dialog).getByText('⚠ Needs Wearing Auspicious Armor')).toBeInTheDocument();
    expect(within(dialog).getByText('⚠ Needs Wearing Malicious Armor')).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        'Evolve into Armarouge? This spends 0 Training Points (you have 0).',
      ),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('radio', { name: /Ceruledge/ }));
    expect(
      await within(dialog).findByText(
        'Evolve into Ceruledge? This spends 0 Training Points (you have 0).',
      ),
    ).toBeInTheDocument();
  });

  it('the ability must be picked when the target lacks it', async () => {
    seed('charcadet', { ability: 'Flame Body' });
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'Evolve' }));
    const dialog = await screen.findByRole('dialog', { name: 'Evolve' });
    const confirm = within(dialog).getByRole('button', { name: 'Confirm' });
    expect(confirm).toBeDisabled();
    await userEvent.selectOptions(
      within(dialog).getByRole('combobox', { name: 'Ability' }),
      'Weak Armor',
    );
    expect(confirm).toBeEnabled();
    await userEvent.click(confirm);
    await waitFor(async () => {
      const saved = (await readSave()).pokemon[0];
      expect(saved.speciesId).toBe('armarouge');
      expect(saved.ability).toBe('Weak Armor');
    });
  });

  it('Abomasnow has no Evolve or Change Form button', async () => {
    seed('abomasnow', { trainingPoints: 100 });
    await renderApp(SHEET);
    await screen.findByRole('textbox', { name: 'Nickname' });
    expect(screen.queryByRole('button', { name: 'Evolve' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Change Form' })).toBeNull();
  });
});
