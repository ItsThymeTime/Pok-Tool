import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet } from '../game/pokemonSheet';
import { useRealData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';

const UID = 'mon1';
const SHEET = `#/box/pokemon/${UID}`;

describe('battle forms on the sheet (real dataset)', () => {
  const data = useRealData();

  function seed(id: string, changes: Partial<PokemonSheet> = {}) {
    const species = JSON.parse(
      readFileSync(`${data.outDir}/pokemon/${id}.json`, 'utf8'),
    ) as PokemonRecord;
    const sheet = createSheet(species, 'Master', UID, { area: 'party', index: 0 });
    seedSave({ pokemon: [{ ...sheet, ...changes }] });
  }
  const saved = async () => (await readSave()).pokemon[0];

  it("Greninja's Battle Bond button turns it into Battle Bond Greninja", async () => {
    seed('greninja', { happiness: 5, loyalty: 5, damage: 3 });
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'Battle Bond' }));
    await waitFor(async () => expect((await saved()).speciesId).toBe('greninja-battle-bond-form'));
    const s = await saved();
    expect(s.damage).toBe(0);
    expect(s.combat.battleBondUsed).toBe(true);
    const row = within(await screen.findByRole('group', { name: 'Battle form' }));
    expect(row.getByText('In Greninja (Battle Bond Form)')).toBeInTheDocument();
  });

  it('Dusk Mane Necrozma bursts with Ultranecrozium Z and switches back to Dusk Mane', async () => {
    seed('necrozma-dusk-mane-form', { heldItem: { kind: 'item', itemId: 'ultranecrozium-z' } });
    await renderApp(SHEET);
    expect(await screen.findByRole('button', { name: 'Change Form' })).toBeInTheDocument();
    const row = within(await screen.findByRole('group', { name: 'Battle form' }));
    await userEvent.click(await row.findByRole('button', { name: 'Necrozma (Ultra Burst Form)' }));
    await waitFor(async () => expect((await saved()).speciesId).toBe('necrozma-ultra-burst-form'));
    expect(screen.queryByRole('button', { name: 'Change Form' })).toBeNull();
    await userEvent.click(
      await within(await screen.findByRole('group', { name: 'Battle form' })).findByRole('button', {
        name: 'Switch off',
      }),
    );
    await waitFor(async () => expect((await saved()).speciesId).toBe('necrozma-dusk-mane-form'));
  });
});
