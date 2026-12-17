import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet } from '../game/pokemonSheet';
import { createTrainer } from '../game/trainerSheet';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { seedSave } from '../test/save';

describe('the trainer team', () => {
  const data = useFixtureData();
  const species = (file: string) =>
    JSON.parse(readFileSync(`${data.outDir}/pokemon/${file}.json`, 'utf8')) as PokemonRecord;

  function seed(pokemon: PokemonSheet[]) {
    seedSave({ trainer: { ...createTrainer(), name: 'Ash' }, pokemon });
  }

  const snover = (changes: Partial<PokemonSheet> = {}) => ({
    ...createSheet(species('snover'), 'Rookie', 'snover1', { area: 'party', index: 0 }),
    ...changes,
  });
  const boxedAbomasnow = () =>
    createSheet(species('abomasnow'), 'Rookie', 'aboma1', { area: 'box', box: 0, index: 0 });

  it('the team lists only the party', async () => {
    seed([snover({ heldItem: { kind: 'item', itemId: 'abomasite' } }), boxedAbomasnow()]);
    await renderApp('#/box/trainer');
    const team = within(await screen.findByRole('region', { name: 'Team' }));
    expect(await team.findByText('Snover')).toBeInTheDocument();
    expect(team.getByText('HP: 5/5')).toBeInTheDocument();
    // The rank is on the Pokémon's own sheet, not in the team list.
    expect(team.queryByText('Rookie')).not.toBeInTheDocument();
    expect(team.getByText('Abomasite')).toBeInTheDocument();
    expect(team.getByRole('link', { name: /Snover/ })).toHaveAttribute(
      'href',
      '#/box/pokemon/snover1',
    );
    expect(team.queryByText('Abomasnow')).not.toBeInTheDocument();
  });

  it('the team is in party order', async () => {
    const second = createSheet(species('snover'), 'Rookie', 'snover2', { area: 'party', index: 1 });
    seed([{ ...second, nickname: 'Second' }, snover({ nickname: 'First' })]);
    await renderApp('#/box/trainer');
    const team = within(await screen.findByRole('region', { name: 'Team' }));
    const links = await team.findAllByRole('link');
    expect(links.map((l) => l.textContent)).toEqual([
      expect.stringContaining('First'),
      expect.stringContaining('Second'),
    ]);
  });

  it('the Box card shows the team as sprites', async () => {
    seed([snover({ nickname: 'Frosty' }), boxedAbomasnow()]);
    await renderApp('#/box');
    const card = within(await screen.findByRole('region', { name: 'Trainer' }));
    expect(await card.findByRole('link', { name: 'Frosty' })).toHaveAttribute(
      'href',
      '#/box/pokemon/snover1',
    );
    expect(card.queryByRole('link', { name: 'Abomasnow' })).not.toBeInTheDocument();
  });

  it('the team updates when a party Pokémon changes', async () => {
    seed([snover()]);
    await renderApp('#/box/trainer');
    const team = within(await screen.findByRole('region', { name: 'Team' }));
    await userEvent.click(await team.findByRole('link', { name: /Snover/ }));
    // Wait for Snover's sheet: the trainer sheet has its own Lower HP button.
    await screen.findByRole('heading', { level: 1, name: 'Snover' });
    await userEvent.click(await screen.findByRole('button', { name: 'Lower HP' }));
    expect(await screen.findByText('HP 4/5')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Box' }));
    await userEvent.click(await screen.findByRole('link', { name: 'Open trainer sheet' }));
    const after = within(await screen.findByRole('region', { name: 'Team' }));
    expect(await after.findByText('HP: 4/5')).toBeInTheDocument();
  });

  it('a party member missing from the dataset is listed by name', async () => {
    seed([snover({ speciesId: 'missingmon', speciesName: 'Missingmon' })]);
    await renderApp('#/box/trainer');
    const team = within(await screen.findByRole('region', { name: 'Team' }));
    expect(await team.findByText('Missingmon')).toBeInTheDocument();
    expect(team.getByText('HP: ?')).toBeInTheDocument();
  });

  it('an empty party says so', async () => {
    seed([boxedAbomasnow()]);
    await renderApp('#/box/trainer');
    const team = within(await screen.findByRole('region', { name: 'Team' }));
    expect(await team.findByText('No Pokémon in the party yet.')).toBeInTheDocument();
  });
});
