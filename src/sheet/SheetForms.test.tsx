import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet } from '../game/pokemonSheet';
import { useRealData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';

const UID = 'mon1';
const SHEET = `#/box/pokemon/${UID}`;

describe('changing form from the sheet (real dataset)', () => {
  const data = useRealData();

  function seed(id: string, ability?: string) {
    const index = JSON.parse(readFileSync(`${data.outDir}/pokemon-index.json`, 'utf8')) as {
      id: string;
      file: string;
    }[];
    const file = index.find((s) => s.id === id)?.file;
    const species = JSON.parse(
      readFileSync(`${data.outDir}/pokemon/${file}.json`, 'utf8'),
    ) as PokemonRecord;
    const sheet = createSheet(species, 'Rookie', UID, { area: 'party', index: 0 });
    seedSave({ pokemon: [ability === undefined ? sheet : { ...sheet, ability }] });
  }

  it('Rotom can change to Heat Rotom and back', async () => {
    seed('rotom');
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'Change Form' }));
    let dialog = await screen.findByRole('dialog', { name: 'Change Form' });
    await userEvent.click(within(dialog).getByRole('radio', { name: /Heat/ }));
    expect(
      within(dialog).getByText(/^Change to .*Heat.*\? This costs nothing\.$/),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await waitFor(async () =>
      expect((await readSave()).pokemon[0].speciesId).toBe('rotom-heat-form'),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Change Form' }));
    dialog = await screen.findByRole('dialog', { name: 'Change Form' });
    await userEvent.click(within(dialog).getByRole('radio', { name: /^Rotom$/ }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await waitFor(async () => expect((await readSave()).pokemon[0].speciesId).toBe('rotom'));
  });

  it('Oricorio has no Change Form button', async () => {
    seed('oricorio-baile-form');
    await renderApp(SHEET);
    await screen.findByRole('textbox', { name: 'Nickname' });
    expect(screen.queryByRole('button', { name: 'Change Form' })).toBeNull();
  });

  it('a form without the current ability asks for one before changing', async () => {
    seed('rotom', 'Not A Rotom Ability');
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'Change Form' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change Form' });
    const confirm = within(dialog).getByRole('button', { name: 'Confirm' });
    expect(confirm).toBeDisabled();
    const ability = within(dialog).getByRole('combobox', { name: 'Ability' });
    await userEvent.selectOptions(ability, within(ability).getAllByRole('option')[1]);
    expect(confirm).toBeEnabled();
    await userEvent.click(confirm);
    await waitFor(async () => {
      const saved = (await readSave()).pokemon[0];
      expect(saved.speciesId).not.toBe('rotom');
      expect(saved.ability).not.toBe('Not A Rotom Ability');
    });
  });
});
