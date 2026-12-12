import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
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

  /** Serve the fixture files, with `change` applied to the JSON of one file. */
  function patchFetch(suffix: string, change: (json: unknown) => unknown) {
    const fixtureFetch = globalThis.fetch;
    vi.stubGlobal('fetch', async (url: string | URL) => {
      const response = await fixtureFetch(url);
      if (!String(url).endsWith(suffix)) return response;
      return new Response(JSON.stringify(change(await response.json())), { status: 200 });
    });
  }

  it('an ability picked for one target is dropped when the target changes', async () => {
    patchFetch('/pokemon/ceruledge.json', (json) => ({
      ...(json as PokemonRecord),
      Ability2: 'Blaze',
    }));
    seed('charcadet', { ability: 'Flame Body' });
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'Evolve' }));
    const dialog = await screen.findByRole('dialog', { name: 'Evolve' });
    await userEvent.selectOptions(
      within(dialog).getByRole('combobox', { name: 'Ability' }),
      'Weak Armor',
    );
    expect(within(dialog).getByRole('button', { name: 'Confirm' })).toBeEnabled();
    await userEvent.click(within(dialog).getByRole('radio', { name: /Ceruledge/ }));
    await within(dialog).findByText(/Evolve into Ceruledge\?/);
    expect(within(dialog).getByRole('combobox', { name: 'Ability' })).toHaveValue('');
    expect(within(dialog).getByRole('button', { name: 'Confirm' })).toBeDisabled();
  });

  it('requirement warnings also show beside the Evolve button', async () => {
    seed('charcadet', { ability: 'Flash Fire' });
    await renderApp(SHEET);
    await screen.findByRole('button', { name: 'Evolve' });
    const warnings = screen.getByRole('list', { name: 'Evolution requirements' });
    expect(
      within(warnings)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      '⚠ Armarouge: Needs Wearing Auspicious Armor',
      '⚠ Ceruledge: Needs Wearing Malicious Armor',
    ]);
  });

  it('no requirement list when the evolution needs only Training Points', async () => {
    seed('snover', { trainingPoints: 42 });
    await renderApp(SHEET);
    await screen.findByRole('button', { name: 'Evolve' });
    expect(screen.queryByRole('list', { name: 'Evolution requirements' })).toBeNull();
  });

  it('a requirement warning never blocks the evolution', async () => {
    seed('charcadet', { ability: 'Flash Fire' });
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'Evolve' }));
    const dialog = await screen.findByRole('dialog', { name: 'Evolve' });
    expect(within(dialog).getByText('⚠ Needs Wearing Auspicious Armor')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await waitFor(async () => expect((await readSave()).pokemon[0].speciesId).toBe('armarouge'));
  });

  it('an unknown Level speed is picked, with unaffordable speeds disabled', async () => {
    patchFetch('/evolutions.json', (json) => {
      const file = json as { families: { edges: { from: string; speed?: string }[] }[] };
      for (const f of file.families)
        for (const e of f.edges) if (e.from === 'snover') e.speed = 'Unknown';
      return file;
    });
    seed('snover', { trainingPoints: 35 });
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'Evolve' }));
    const dialog = await screen.findByRole('dialog', { name: 'Evolve' });
    const speed = within(dialog).getByRole('combobox', { name: 'Speed' });
    expect(speed).toHaveValue('Fast');
    expect(within(dialog).getByRole('option', { name: 'Fast 10' })).toBeEnabled();
    expect(within(dialog).getByRole('option', { name: 'Medium 30' })).toBeEnabled();
    expect(within(dialog).getByRole('option', { name: 'Slow 50' })).toBeDisabled();
    expect(
      within(dialog).getByText(
        'Evolve into Abomasnow? This spends 10 Training Points (you have 35).',
      ),
    ).toBeInTheDocument();
    await userEvent.selectOptions(speed, 'Medium');
    expect(
      within(dialog).getByText(
        'Evolve into Abomasnow? This spends 30 Training Points (you have 35).',
      ),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await waitFor(async () => {
      const saved = (await readSave()).pokemon[0];
      expect(saved.speciesId).toBe('abomasnow');
      expect(saved.trainingPoints).toBe(5);
    });
  });
});
