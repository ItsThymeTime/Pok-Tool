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
const MEGA = 'Abomasnow (Mega Form)';

describe('battle forms on the sheet', () => {
  const data = useFixtureData();
  const record = (file: string) =>
    JSON.parse(readFileSync(`${data.outDir}/pokemon/${file}.json`, 'utf8')) as PokemonRecord;

  const abomasnow = (changes: Partial<PokemonSheet> = {}): PokemonSheet => ({
    ...createSheet(record('abomasnow'), 'Rookie', 'aboma', { area: 'party', index: 0 }),
    ability: 'Soundproof',
    ...changes,
  });
  const holding = { heldItem: { kind: 'item' as const, itemId: 'abomasite' } };
  const keyStone = { ...createTrainer(), keyStone: { owned: true, charges: 10 } };
  const formRow = async () => within(await screen.findByRole('group', { name: 'Battle form' }));
  const saved = async () => (await readSave()).pokemon[0];

  it('the Mega switch is locked until Abomasite is held', async () => {
    seedSave({ pokemon: [abomasnow()], trainer: keyStone });
    await renderApp(SHEET);
    const row = await formRow();
    expect(await row.findByRole('button', { name: MEGA })).toBeDisabled();
    expect(row.getByText('Needs Abomasite held')).toBeInTheDocument();
  });

  it('with the stone but no trainer it needs a Key Stone', async () => {
    seedSave({ pokemon: [abomasnow(holding)] });
    await renderApp(SHEET);
    const row = await formRow();
    expect(await row.findByText('Needs a trainer with a Key Stone')).toBeInTheDocument();
    expect(row.getByRole('button', { name: MEGA })).toBeDisabled();
  });

  it('Mega Evolving spends a charge and a Will and starts full', async () => {
    seedSave({ pokemon: [abomasnow({ ...holding, damage: 2 })], trainer: keyStone });
    await renderApp(SHEET);
    await userEvent.click(await (await formRow()).findByRole('button', { name: MEGA }));
    await waitFor(async () => expect((await saved()).speciesId).toBe('abomasnow-mega-form'));
    const save = await readSave();
    expect(save.trainer?.keyStone.charges).toBe(9);
    expect(save.pokemon[0].damage).toBe(0);
    expect(save.pokemon[0].battleForm?.baseTrack).toEqual({
      damage: 2,
      lethalDamage: 0,
      willSpent: 1,
      statuses: [],
    });
    expect(await screen.findByText(`Abomasnow Mega Evolved into ${MEGA}!`)).toBeInTheDocument();
    expect((await formRow()).getByText(`In ${MEGA}`)).toBeInTheDocument();
  });

  it('Switch off brings back the original form', async () => {
    const before = abomasnow({ ...holding, damage: 2 });
    const mega = { ...switchOn(before, record('abomasnow-mega-form'), 'mega'), damage: 3 };
    seedSave({ pokemon: [mega], trainer: keyStone });
    await renderApp(SHEET);
    await userEvent.click(await (await formRow()).findByRole('button', { name: 'Switch off' }));
    await waitFor(async () => expect((await saved()).speciesId).toBe('abomasnow'));
    const back = await saved();
    expect([back.damage, back.willSpent, back.ability]).toEqual([2, 1, 'Soundproof']);
    expect(back).not.toHaveProperty('battleForm');
    expect(await screen.findByText('Abomasnow is back to normal.')).toBeInTheDocument();
  });

  it('no Will left locks the Mega', async () => {
    seedSave({ pokemon: [abomasnow({ ...holding, willSpent: 99 })], trainer: keyStone });
    await renderApp(SHEET);
    const row = await formRow();
    expect(await row.findByText('Needs 1 Will')).toBeInTheDocument();
    expect(row.getByRole('button', { name: MEGA })).toBeDisabled();
  });

  it('a Pokémon with no battle form has no Battle form row', async () => {
    seedSave({
      pokemon: [createSheet(record('snover'), 'Rookie', 'aboma', { area: 'party', index: 0 })],
    });
    await renderApp(SHEET);
    expect(await screen.findByRole('heading', { name: 'Snover' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Battle form' })).toBeNull();
  });

  it('the build is locked while a battle form is on', async () => {
    const mega = switchOn(abomasnow(holding), record('abomasnow-mega-form'), 'mega');
    seedSave({ pokemon: [mega], trainer: keyStone });
    await renderApp(SHEET);
    expect(await screen.findByRole('button', { name: 'Raise Strength' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Lower Strength' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Ability' })).toBeDisabled();
    expect(screen.getByText('Switch off to change its build.')).toBeInTheDocument();
  });

  it('ending the Mega clears the Mega Evolved message', async () => {
    seedSave({
      pokemon: [abomasnow(holding)],
      trainer: { ...keyStone, keyStone: { owned: true, charges: 1 } },
    });
    await renderApp(SHEET);
    await userEvent.click(await (await formRow()).findByRole('button', { name: MEGA }));
    expect(await screen.findByText(`Abomasnow Mega Evolved into ${MEGA}!`)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'New round' }));
    expect(
      await screen.findByText('Out of Mega charges: Abomasnow is back to normal.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Mega Evolved into/)).toBeNull();
  });
});
