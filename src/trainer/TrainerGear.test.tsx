import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createTrainer, type TrainerSheet } from '../game/trainerSheet';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';

const SHEET = '#/box/trainer';

function seedTrainer(changes: Partial<TrainerSheet> = {}) {
  seedSave({ trainer: { ...createTrainer(), ...changes } });
}

const savedTrainer = async () => {
  const { trainer } = await readSave();
  if (!trainer) throw new Error('no trainer saved');
  return trainer;
};

describe('the trainer gear', () => {
  useFixtureData();

  it('the nature shows its keywords without its Confidence', async () => {
    seedTrainer();
    await renderApp(SHEET);
    await userEvent.selectOptions(await screen.findByLabelText('Nature'), 'Adamant');
    expect(screen.getByText('Powerful, Fierce, Relentless')).toBeInTheDocument();
    expect(screen.queryByText(/Confidence/)).not.toBeInTheDocument();
    await waitFor(async () => expect((await savedTrainer()).natureId).toBe('adamant'));
  });

  it('the Character panel has no Concept field', async () => {
    seedTrainer();
    await renderApp(SHEET);
    await screen.findByLabelText('Nature');
    expect(screen.queryByLabelText('Concept')).not.toBeInTheDocument();
  });

  it('achievements can be ticked done', async () => {
    seedTrainer();
    await renderApp(SHEET);
    await userEvent.type(await screen.findByLabelText('New achievement'), 'Beat Brock');
    await userEvent.click(screen.getByRole('button', { name: 'Add achievement' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Beat Brock' }));
    await waitFor(async () =>
      expect((await savedTrainer()).achievements).toEqual([{ text: 'Beat Brock', done: true }]),
    );
  });

  it('a dataset item in a pocket is stored as an item', async () => {
    seedTrainer();
    await renderApp(SHEET);
    const big = await screen.findByRole('group', { name: 'Big Pocket' });
    await userEvent.type(within(big).getByLabelText('New Big Pocket item'), 'Potion');
    await userEvent.click(within(big).getByRole('button', { name: 'Add item' }));
    await userEvent.type(within(big).getByLabelText('New Big Pocket item'), 'Lucky rock');
    await userEvent.click(within(big).getByRole('button', { name: 'Add item' }));
    await waitFor(async () =>
      expect((await savedTrainer()).bigPocket).toEqual([
        { item: { kind: 'item', itemId: 'potion' }, quantity: 1 },
        { item: { kind: 'text', text: 'Lucky rock' }, quantity: 1 },
      ]),
    );
    await userEvent.click(within(big).getByRole('button', { name: 'Raise Lucky rock' }));
    expect(within(big).getByText('Lucky rock 2')).toBeInTheDocument();
    await userEvent.click(within(big).getByRole('button', { name: 'Remove Potion' }));
    await waitFor(async () => expect((await savedTrainer()).bigPocket).toHaveLength(1));
  });

  it('the small pocket keeps its own items', async () => {
    seedTrainer();
    await renderApp(SHEET);
    const small = await screen.findByRole('group', { name: 'Small Pocket' });
    await userEvent.type(within(small).getByLabelText('New Small Pocket item'), 'Abomasite');
    await userEvent.click(within(small).getByRole('button', { name: 'Add item' }));
    await waitFor(async () =>
      expect((await savedTrainer()).smallPocket).toEqual([
        { item: { kind: 'item', itemId: 'abomasite' }, quantity: 1 },
      ]),
    );
  });

  it('opening a potion fills the open bottle', async () => {
    seedTrainer({ potions: { potion: 0, 'super-potion': 1, 'hyper-potion': 0 } });
    await renderApp(SHEET);
    const potions = await screen.findByRole('group', { name: 'Potions Pocket' });
    expect(within(potions).getByText('No potion open')).toBeInTheDocument();
    await userEvent.click(within(potions).getByRole('button', { name: 'Open one Super Potion' }));
    expect(within(potions).getByText('Open: Super Potion')).toBeInTheDocument();
    expect(within(potions).getByText('Units left 4 / 4')).toBeInTheDocument();
    expect(within(potions).getByText('Super Potion 0')).toBeInTheDocument();
    await userEvent.click(within(potions).getByRole('button', { name: 'Lower Units left' }));
    expect(within(potions).getByText('Units left 3 / 4')).toBeInTheDocument();
    await waitFor(async () =>
      expect((await savedTrainer()).openPotion).toEqual({ potionId: 'super-potion', unitsLeft: 3 }),
    );
  });

  it('Open one is disabled with none left', async () => {
    seedTrainer();
    await renderApp(SHEET);
    const potions = await screen.findByRole('group', { name: 'Potions Pocket' });
    expect(within(potions).getByRole('button', { name: 'Open one Hyper Potion' })).toBeDisabled();
    await userEvent.click(within(potions).getByRole('button', { name: 'Raise Hyper Potion' }));
    expect(within(potions).getByRole('button', { name: 'Open one Hyper Potion' })).toBeEnabled();
  });

  it('the Key Stone recharges to 10', async () => {
    seedTrainer();
    await renderApp(SHEET);
    expect(screen.queryByText(/Mega charges/)).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Has a Key Stone' }));
    const lower = screen.getByRole('button', { name: 'Lower Mega charges' });
    await userEvent.click(lower);
    await userEvent.click(lower);
    expect(screen.getByText('Mega charges 8 / 10')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Recharge' }));
    expect(screen.getByText('Mega charges 10 / 10')).toBeInTheDocument();
    await waitFor(async () =>
      expect((await savedTrainer()).keyStone).toEqual({ owned: true, charges: 10 }),
    );
  });

  it('badges can be added and removed', async () => {
    seedTrainer();
    await renderApp(SHEET);
    await userEvent.type(await screen.findByLabelText('New badge'), 'Boulder Badge');
    await userEvent.click(screen.getByRole('button', { name: 'Add badge' }));
    await waitFor(async () => expect((await savedTrainer()).badges).toEqual(['Boulder Badge']));
    await userEvent.click(screen.getByRole('button', { name: 'Remove Boulder Badge' }));
    await waitFor(async () => expect((await savedTrainer()).badges).toEqual([]));
  });

  it('key items such as a bike can be added and removed', async () => {
    seedTrainer();
    await renderApp(SHEET);
    const panel = await screen.findByRole('region', { name: 'Badges and Key Items' });
    const keyItems = within(panel).getByRole('group', { name: 'Key Items' });
    await userEvent.type(within(keyItems).getByLabelText('New key item'), 'Bike');
    await userEvent.click(within(keyItems).getByRole('button', { name: 'Add key item' }));
    await userEvent.type(within(keyItems).getByLabelText('New key item'), 'Old Rod');
    await userEvent.click(within(keyItems).getByRole('button', { name: 'Add key item' }));
    expect(within(keyItems).getByText('Bike')).toBeInTheDocument();
    await waitFor(async () => expect((await savedTrainer()).keyItems).toEqual(['Bike', 'Old Rod']));
    await userEvent.click(within(keyItems).getByRole('button', { name: 'Remove Bike' }));
    await waitFor(async () => expect((await savedTrainer()).keyItems).toEqual(['Old Rod']));
  });
});
