import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createTrainer, type TrainerSheet } from '../game/trainerSheet';
import { DEFAULT_OPTIONS } from '../rules';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';

const SHEET = '#/box/trainer';

function seedTrainer(changes: Partial<TrainerSheet> = {}, lethalDamage = false) {
  seedSave({
    options: { ...DEFAULT_OPTIONS, lethalDamage },
    trainer: { ...createTrainer(), ...changes },
  });
}

const savedTrainer = async () => {
  const { trainer } = await readSave();
  if (!trainer) throw new Error('no trainer saved');
  return trainer;
};

describe('the trainer card and sheet', () => {
  useFixtureData();

  it('the Box shows No trainer yet and Create trainer opens the sheet', async () => {
    await renderApp('#/box');
    expect(await screen.findByText('No trainer yet')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Create trainer' }));
    expect(await screen.findByLabelText('Character name')).toBeInTheDocument();
    await waitFor(async () => expect((await savedTrainer()).rank).toBe('Rookie'));
  });

  it('the trainer sheet without a trainer offers to create one', async () => {
    await renderApp(SHEET);
    expect(await screen.findByText('No trainer yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create trainer' })).toBeInTheDocument();
  });

  it('the Box card shows the trainer', async () => {
    seedTrainer({ name: 'Ash' });
    await renderApp('#/box');
    expect(await screen.findByText('Ash')).toBeInTheDocument();
    expect(screen.getByText('Rookie · Teen')).toBeInTheDocument();
    expect(screen.getByText('HP 5/5')).toBeInTheDocument();
    expect(screen.getByText('Will 4/4')).toBeInTheDocument();
    expect(screen.getByText('₽ 2,000')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open trainer sheet' })).toHaveAttribute(
      'href',
      '#/box/trainer',
    );
  });

  it('the sheet shows HP and Will, and damage lowers HP', async () => {
    seedTrainer();
    await renderApp(SHEET);
    expect(await screen.findByText('HP 5/5')).toBeInTheDocument();
    expect(screen.getByText('Will 4/4')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Lower HP' }));
    expect(screen.getByText('HP 4/5')).toBeInTheDocument();
    await waitFor(async () => expect((await savedTrainer()).damage).toBe(1));
  });

  it('lethal damage shows only when the option is on', async () => {
    seedTrainer({}, true);
    await renderApp(SHEET);
    expect(await screen.findByText('Lethal damage 0')).toBeInTheDocument();
  });

  it('lethal damage is hidden when the option is off', async () => {
    seedTrainer();
    await renderApp(SHEET);
    await screen.findByText('HP 5/5');
    expect(screen.queryByText(/Lethal damage/)).not.toBeInTheDocument();
  });

  it('typing a negative money amount stores 0', async () => {
    seedTrainer();
    await renderApp(SHEET);
    const money = await screen.findByLabelText('Money');
    await userEvent.clear(money);
    await userEvent.type(money, '-5');
    await waitFor(async () => expect((await savedTrainer()).money).toBe(0));
  });

  it('edits persist', async () => {
    seedTrainer();
    await renderApp(SHEET);
    await userEvent.type(await screen.findByLabelText('Character name'), 'Ash');
    await userEvent.type(screen.getByLabelText('Player name'), 'Colton');
    await userEvent.selectOptions(screen.getByLabelText('Age'), 'Adult');
    await userEvent.selectOptions(screen.getByLabelText('Rank'), 'Standard');
    await userEvent.type(screen.getByLabelText("League / Trainer's Licence"), 'Kanto');
    await waitFor(async () =>
      expect(await savedTrainer()).toMatchObject({
        name: 'Ash',
        playerName: 'Colton',
        age: 'Adult',
        rank: 'Standard',
        league: 'Kanto',
      }),
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Ash' })).toBeInTheDocument();
  });
});
