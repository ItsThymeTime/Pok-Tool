import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createTrainer, type TrainerSheet } from '../game/trainerSheet';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';

const SHEET = '#/box/trainer';

function seedTrainer(changes: Partial<TrainerSheet> = {}) {
  seedSave({ trainer: { ...createTrainer(), name: 'Ash', ...changes } });
}

const savedTrainer = async () => {
  const { trainer } = await readSave();
  if (!trainer) throw new Error('no trainer saved');
  return trainer;
};

describe('the trainer build', () => {
  useFixtureData();

  it('spending past the budget shows the message', async () => {
    seedTrainer();
    await renderApp(SHEET);
    const raise = await screen.findByRole('button', { name: 'Raise Strength' });
    for (let i = 0; i < 4; i++) await userEvent.click(raise);
    expect(screen.getByText('Strength 5 / 5')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Raise Dexterity' }));
    expect(await screen.findByText("You don't have enough points to spend.")).toBeInTheDocument();
    expect(screen.getByText('Dexterity 1 / 5')).toBeInTheDocument();
    await waitFor(async () => expect((await savedTrainer()).attributePoints.Strength).toBe(4));
  });

  it('lowering the age shows over by N', async () => {
    seedTrainer({
      age: 'Adult',
      attributePoints: { Strength: 4, Dexterity: 4, Vitality: 0, Insight: 0 },
    });
    await renderApp(SHEET);
    await userEvent.selectOptions(await screen.findByLabelText('Age'), 'Child');
    const attributes = screen.getByRole('heading', { name: /^Attributes/ });
    expect(attributes).toHaveTextContent('over by 6');
    await userEvent.click(screen.getByRole('button', { name: 'Raise Insight' }));
    expect(await screen.findByText("You don't have enough points to spend.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Lower Strength' }));
    expect(attributes).toHaveTextContent('over by 5');
    await waitFor(async () => expect((await savedTrainer()).attributePoints.Strength).toBe(3));
  });

  it('social attributes have their own budget', async () => {
    seedTrainer();
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'Raise Clever' }));
    expect(screen.getByText('Clever 2')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^Social attributes/ })).toHaveTextContent(
      '3 points left',
    );
  });

  it('the skills list the Knowledge group', async () => {
    seedTrainer();
    await renderApp(SHEET);
    const knowledge = await screen.findByRole('group', { name: 'Knowledge' });
    for (const skill of ['Crafts', 'Lore', 'Medicine', 'Science']) {
      expect(within(knowledge).getByText(`${skill} 0 / 2`)).toBeInTheDocument();
    }
  });

  it('a skill roll opens the dice drawer with the pool', async () => {
    seedTrainer();
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'Raise Lore' }));
    expect(screen.getByRole('combobox', { name: 'Attribute for Lore' })).toHaveValue('Insight');
    await userEvent.click(screen.getByRole('button', { name: 'Roll Lore' }));
    const drawer = screen.getByRole('dialog', { name: 'Dice' });
    expect(within(drawer).getByLabelText('Number of dice')).toHaveValue(2);
    expect(within(drawer).getByText('Ash · Insight + Lore')).toBeInTheDocument();
  });

  it('an extra skill can be added and removed', async () => {
    seedTrainer();
    await renderApp(SHEET);
    await userEvent.type(await screen.findByLabelText('New skill name'), 'Cooking');
    await userEvent.click(screen.getByRole('button', { name: 'Add skill' }));
    await userEvent.click(screen.getByRole('button', { name: 'Raise Cooking' }));
    expect(screen.getByText('Cooking 1 / 2')).toBeInTheDocument();
    await waitFor(async () =>
      expect((await savedTrainer()).extraSkills).toEqual([{ name: 'Cooking', value: 1 }]),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Remove Cooking' }));
    await waitFor(async () => expect((await savedTrainer()).extraSkills).toEqual([]));
  });
});
