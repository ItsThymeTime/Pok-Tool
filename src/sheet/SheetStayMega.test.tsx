import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { switchOn } from '../game/battleForms';
import { createSheet, type PokemonSheet } from '../game/pokemonSheet';
import { createTrainer } from '../game/trainerSheet';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';

const SHEET = '#/box/pokemon/aboma';

describe('Stay Mega and New battle', () => {
  const data = useFixtureData();
  const record = (file: string) =>
    JSON.parse(readFileSync(`${data.outDir}/pokemon/${file}.json`, 'utf8')) as PokemonRecord;

  function seedMega(charges: number, changes: Partial<PokemonSheet> = {}) {
    const base = createSheet(record('abomasnow'), 'Rookie', 'aboma', { area: 'party', index: 0 });
    const mega = switchOn(base, record('abomasnow-mega-form'), 'mega');
    seedSave({
      pokemon: [{ ...mega, ...changes }],
      trainer: { ...createTrainer(), keyStone: { owned: true, charges } },
    });
  }
  const saved = async () => (await readSave()).pokemon[0];
  const stayGroup = async () => within(await screen.findByRole('group', { name: 'Stay Mega?' }));

  it('New round on a Mega asks to stay; Yes spends a charge', async () => {
    seedMega(5);
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'New round' }));
    const group = await stayGroup();
    expect(group.getByText('Spend 1 Mega charge to stay Mega?')).toBeInTheDocument();
    await userEvent.click(group.getByRole('button', { name: 'Yes' }));
    await waitFor(async () => expect((await readSave()).trainer?.keyStone.charges).toBe(4));
    expect((await saved()).speciesId).toBe('abomasnow-mega-form');
    expect((await saved()).battleForm?.stayPending).toBe(false);
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Stay Mega?' })).toBeNull());
  });

  it('No ends the Mega', async () => {
    seedMega(5);
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'New round' }));
    await userEvent.click((await stayGroup()).getByRole('button', { name: 'No' }));
    await waitFor(async () => expect((await saved()).speciesId).toBe('abomasnow'));
    expect((await readSave()).trainer?.keyStone.charges).toBe(5);
    expect(await screen.findByText('Abomasnow is back to normal.')).toBeInTheDocument();
  });

  it('New round with no charges ends the Mega and says so', async () => {
    seedMega(0);
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'New round' }));
    await waitFor(async () => expect((await saved()).speciesId).toBe('abomasnow'));
    expect(
      await screen.findByText('Out of Mega charges: Abomasnow is back to normal.'),
    ).toBeInTheDocument();
  });

  it('the Stay Mega question is still there after a reload', async () => {
    const base = createSheet(record('abomasnow'), 'Rookie', 'aboma', { area: 'party', index: 0 });
    const mega = switchOn(base, record('abomasnow-mega-form'), 'mega');
    seedMega(5, { battleForm: { ...mega.battleForm!, stayPending: true } });
    await renderApp(SHEET);
    expect((await stayGroup()).getByRole('button', { name: 'Yes' })).toBeInTheDocument();
  });

  it('New battle ends a Mega', async () => {
    seedMega(5);
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'New battle' }));
    await waitFor(async () => expect((await saved()).speciesId).toBe('abomasnow'));
    expect(await screen.findByText('Abomasnow is back to normal.')).toBeInTheDocument();
  });

  it('New round waits for the Stay Mega answer', async () => {
    seedMega(5);
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'New round' }));
    await stayGroup();
    expect(screen.getByRole('button', { name: 'New round' })).toBeDisabled();
  });
});
