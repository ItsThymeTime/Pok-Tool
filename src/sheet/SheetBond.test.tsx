import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet, type Slot } from '../game/pokemonSheet';
import { createTrainer, type TrainerSheet } from '../game/trainerSheet';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';

describe('the party Battle Bond cap and the rank warning', () => {
  const data = useFixtureData();
  const snoverRecord = () =>
    JSON.parse(readFileSync(`${data.outDir}/pokemon/snover.json`, 'utf8')) as PokemonRecord;

  const mon = (uid: string, slot: Slot, changes: Partial<PokemonSheet> = {}): PokemonSheet => ({
    ...createSheet(snoverRecord(), 'Rookie', uid, slot),
    happiness: 5,
    loyalty: 5,
    ...changes,
  });
  const first = () => mon('first', { area: 'party', index: 0 }, { nickname: 'Frosty' });
  const second = () => mon('second', { area: 'party', index: 1 });
  const trainer = (changes: Partial<TrainerSheet> = {}) => ({
    ...createTrainer(),
    name: 'Ash',
    ...changes,
  });

  it('a capped party Pokémon shows who holds the level', async () => {
    seedSave({ pokemon: [first(), second()] });
    await renderApp('#/box/pokemon/second');
    expect(
      await screen.findByText('Battle Bond level 4 (capped: Frosty holds level 5)'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Battle Bond' })).toBeNull();
  });

  it('a boxed Pokémon shows its own level', async () => {
    seedSave({ pokemon: [first(), mon('boxed', { area: 'box', box: 0, index: 0 })] });
    await renderApp('#/box/pokemon/boxed');
    expect(await screen.findByText('Battle Bond level 5 (in the box)')).toBeInTheDocument();
  });

  it('the lead picker swaps the holder', async () => {
    seedSave({ pokemon: [first(), second()], trainer: trainer() });
    await renderApp('#/box/trainer');
    const team = within(await screen.findByRole('region', { name: 'Team' }));
    await userEvent.selectOptions(
      await team.findByRole('combobox', { name: 'Battle Bond lead' }),
      'second',
    );
    await waitFor(async () => expect((await readSave()).trainer?.battleBondLead).toBe('second'));
  });

  it('the lead decides who is capped', async () => {
    seedSave({ pokemon: [first(), second()], trainer: trainer({ battleBondLead: 'second' }) });
    await renderApp('#/box/pokemon/first');
    expect(
      await screen.findByText('Battle Bond level 4 (capped: Snover holds level 5)'),
    ).toBeInTheDocument();
  });

  it('no tie shows the lead as text', async () => {
    seedSave({
      pokemon: [first(), { ...second(), loyalty: 4 }],
      trainer: trainer(),
    });
    await renderApp('#/box/trainer');
    const team = within(await screen.findByRole('region', { name: 'Team' }));
    expect(await team.findByText('Battle Bond lead: Frosty, level 5')).toBeInTheDocument();
    expect(team.queryByRole('combobox', { name: 'Battle Bond lead' })).toBeNull();
  });

  it('a Pokémon ranked above its trainer shows a warning', async () => {
    seedSave({ pokemon: [first(), { ...second(), rank: 'Ace' }], trainer: trainer() });
    await renderApp('#/box/pokemon/second');
    expect(await screen.findByText('⚠ Ranked past its trainer (Rookie)')).toBeInTheDocument();
  });

  it('without a trainer there is no rank warning', async () => {
    seedSave({ pokemon: [{ ...second(), rank: 'Ace' }] });
    await renderApp('#/box/pokemon/second');
    expect(await screen.findByRole('heading', { name: 'Snover' })).toBeInTheDocument();
    expect(screen.queryByText(/Ranked past its trainer/)).toBeNull();
  });
});
