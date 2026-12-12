import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet } from '../game/pokemonSheet';
import type { Options } from '../save/types';
import { DEFAULT_OPTIONS } from '../rules';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';

const UID = 'snover1';
const SHEET = `#/box/pokemon/${UID}`;

describe('the Pokémon sheet', () => {
  const data = useFixtureData();
  const snover = () =>
    JSON.parse(readFileSync(`${data.outDir}/pokemon/snover.json`, 'utf8')) as PokemonRecord;

  /** Seed Snover at Rookie, with changes to its sheet and the options. */
  function seedSnover(changes: Partial<PokemonSheet> = {}, options: Partial<Options> = {}) {
    const sheet = createSheet(snover(), 'Rookie', UID, { area: 'party', index: 0 });
    seedSave({ options: { ...DEFAULT_OPTIONS, ...options }, pokemon: [{ ...sheet, ...changes }] });
  }

  const saved = async () => (await readSave()).pokemon[0];
  const snoverSkills = () =>
    createSheet(snover(), 'Rookie', UID, { area: 'party', index: 0 }).skills;

  it("the sheet shows Snover's derived numbers", async () => {
    seedSnover();
    await renderApp(SHEET);
    expect(await screen.findByText('HP 5/5')).toBeInTheDocument();
    expect(screen.getByText('Will 5/5')).toBeInTheDocument();
    expect(screen.getByText('Defense 2')).toBeInTheDocument();
    expect(screen.getByText('Initiative 1')).toBeInTheDocument();
  });

  it('spending past the budget shows the message', async () => {
    seedSnover();
    await renderApp(SHEET);
    const raise = await screen.findByRole('button', { name: 'Raise Strength' });
    await userEvent.click(raise);
    await userEvent.click(raise);
    expect(screen.getByText('Strength 4 / 4')).toBeInTheDocument();
    expect(screen.getByText('0 points left')).toBeInTheDocument();
    await userEvent.click(raise);
    expect(await screen.findByText("You don't have enough points to spend.")).toBeInTheDocument();
    expect(screen.getByText('Strength 4 / 4')).toBeInTheDocument();
    await waitFor(async () => expect((await saved()).attributePoints.Strength).toBe(2));
  });

  it('at Master the Evasion and Clash numbers match the pools the Combat buttons roll', async () => {
    seedSnover({ rank: 'Master', skills: { ...snoverSkills(), Evasion: 1, Clash: 1 } });
    await renderApp(SHEET);
    // Dexterity 1 + Evasion 1 + 2 extra dice; Strength 2 / Special 2 + Clash 1 + 2.
    expect(await screen.findByText('Evasion pool 4')).toBeInTheDocument();
    expect(screen.getByText('Clash pool (physical) 5')).toBeInTheDocument();
    expect(screen.getByText('Clash pool (special) 5')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Evasion' }));
    const drawer = screen.getByRole('dialog', { name: 'Dice' });
    expect(within(drawer).getByLabelText('Number of dice')).toHaveValue(4);
    await userEvent.click(within(drawer).getByRole('button', { name: 'Close dice' }));
    await userEvent.click(screen.getByRole('button', { name: 'Clash (physical)' }));
    expect(within(drawer).getByLabelText('Number of dice')).toHaveValue(5);
  });

  it('option 2 changes Sp. Defense', async () => {
    seedSnover({}, { defense: 'vitality-insight' });
    await renderApp(SHEET);
    expect(await screen.findByText('Sp. Defense 2')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Raise Insight' }));
    expect(await screen.findByText('Sp. Defense 3')).toBeInTheDocument();
    expect(screen.getByText('Defense 2')).toBeInTheDocument();
  });

  it('lethal damage is hidden when the option is off', async () => {
    seedSnover();
    await renderApp(SHEET);
    expect(await screen.findByText('HP 5/5')).toBeInTheDocument();
    expect(screen.queryByText(/Lethal damage/)).toBeNull();
  });

  it('lethal damage shows only when the option is on', async () => {
    seedSnover({}, { lethalDamage: true });
    await renderApp(SHEET);
    expect(await screen.findByText('Lethal damage 0')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Raise Lethal damage' }));
    expect(screen.getByText('Lethal damage 1')).toBeInTheDocument();
    await waitFor(async () => expect((await saved()).lethalDamage).toBe(1));
  });

  it('taking damage to 0 shows Fainted', async () => {
    seedSnover();
    await renderApp(SHEET);
    const lower = await screen.findByRole('button', { name: 'Lower HP' });
    expect(screen.getByText('Healthy')).toBeInTheDocument();
    for (let i = 0; i < 6; i++) await userEvent.click(lower);
    expect(screen.getByText('HP 0/5')).toBeInTheDocument();
    expect(screen.getByText('Fainted')).toBeInTheDocument();
    await waitFor(async () => expect((await saved()).damage).toBe(5));
  });

  it('the first + after max HP and Will drop heals a point', async () => {
    // Damage and Will spent left over from a bigger max (Snover's are 5).
    seedSnover({ damage: 7, willSpent: 9 });
    await renderApp(SHEET);
    expect(await screen.findByText('HP 0/5')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Raise HP' }));
    expect(screen.getByText('HP 1/5')).toBeInTheDocument();
    expect(screen.getByText('Will 0/5')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Raise Will' }));
    expect(screen.getByText('Will 1/5')).toBeInTheDocument();
    await waitFor(async () => expect(await saved()).toMatchObject({ damage: 4, willSpent: 4 }));
  });

  it('statuses show in the status line', async () => {
    seedSnover();
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Sleep' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Poison' }));
    expect(screen.getByText('Poison, Sleep')).toBeInTheDocument();
    await waitFor(async () => expect((await saved()).statuses).toEqual(['Poison', 'Sleep']));
  });

  it('Snover lists Fire as extremely effective (+2)', async () => {
    seedSnover();
    await renderApp(SHEET);
    const extremely = await screen.findByRole('group', { name: 'Extremely effective (+2)' });
    expect(within(extremely).getByText('Fire')).toBeInTheDocument();
    const notVery = screen.getByRole('group', { name: 'Not very effective (−1)' });
    expect(within(notVery).getByText('Water')).toBeInTheDocument();
  });

  it('a skill roll opens the dice drawer with the pool', async () => {
    seedSnover();
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'Raise Brawl' }));
    const attribute = screen.getByRole('combobox', { name: 'Attribute for Brawl' });
    await userEvent.selectOptions(attribute, 'Strength');
    await userEvent.click(screen.getByRole('button', { name: 'Roll Brawl' }));
    const drawer = screen.getByRole('dialog', { name: 'Dice' });
    expect(within(drawer).getByLabelText('Number of dice')).toHaveValue(3);
    expect(within(drawer).getByText('Snover · Strength + Brawl')).toBeInTheDocument();
  });

  it('extra skills spend skill points and can be removed', async () => {
    seedSnover();
    await renderApp(SHEET);
    await userEvent.type(await screen.findByRole('textbox', { name: 'New skill name' }), 'Dance');
    await userEvent.click(screen.getByRole('button', { name: 'Add skill' }));
    await userEvent.click(screen.getByRole('button', { name: 'Raise Dance' }));
    expect(screen.getByText('Dance 1 / 2')).toBeInTheDocument();
    expect(screen.getByText('9 points left')).toBeInTheDocument();
    await waitFor(async () =>
      expect((await saved()).extraSkills).toEqual([{ name: 'Dance', value: 1 }]),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Remove Dance' }));
    expect(screen.getByText('10 points left')).toBeInTheDocument();
    await waitFor(async () => expect((await saved()).extraSkills).toEqual([]));
  });

  it("Training Points can't go negative", async () => {
    seedSnover({ trainingPoints: 3 });
    await renderApp(SHEET);
    const input = await screen.findByRole('spinbutton', { name: 'Training Points' });
    await userEvent.clear(input);
    await userEvent.type(input, '-5');
    await waitFor(async () => expect((await saved()).trainingPoints).toBe(0));
    await userEvent.tab();
    expect(input).toHaveValue(0);
  });

  it('a sheet whose species left the dataset shows a message', async () => {
    seedSnover({ speciesId: 'missingmon', speciesName: 'Missingmon' });
    await renderApp(SHEET);
    expect(
      await screen.findByText(
        "Missingmon isn't in the Pokédex any more, so its sheet can't be shown.",
      ),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Release' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, release' }));
    await waitFor(async () => expect((await readSave()).pokemon).toEqual([]));
    expect(window.location.hash).toBe('#/box');
  });

  it('a missing Pokémon shows No entry found', async () => {
    seedSnover();
    await renderApp('#/box/pokemon/nobody');
    expect(await screen.findByRole('heading', { name: 'No entry found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the Box' })).toHaveAttribute('href', '#/box');
  });

  it('edits persist', async () => {
    seedSnover();
    await renderApp(SHEET);
    await userEvent.type(await screen.findByRole('textbox', { name: 'Nickname' }), 'Frosty');
    await waitFor(async () => expect((await saved()).nickname).toBe('Frosty'));
  });

  it('a held item matching an item name is stored as that item', async () => {
    seedSnover();
    await renderApp(SHEET);
    const input = await screen.findByRole('combobox', { name: 'Held item' });
    await userEvent.type(input, 'Lucky rock');
    await waitFor(async () =>
      expect((await saved()).heldItem).toEqual({ kind: 'text', text: 'Lucky rock' }),
    );
    await userEvent.clear(input);
    await waitFor(async () => expect((await saved()).heldItem).toBeNull());
    await userEvent.type(input, 'abomasite');
    await waitFor(async () =>
      expect((await saved()).heldItem).toEqual({ kind: 'item', itemId: 'abomasite' }),
    );
  });

  it('the nature shows its keywords without its Confidence', async () => {
    seedSnover();
    await renderApp(SHEET);
    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: 'Nature' }),
      'Adamant',
    );
    expect(screen.getByText('Powerful, Fierce, Relentless')).toBeInTheDocument();
    expect(screen.queryByText(/Confidence/)).not.toBeInTheDocument();
    await waitFor(async () => expect((await saved()).natureId).toBe('adamant'));
  });
});
