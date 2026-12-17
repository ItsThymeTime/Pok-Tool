import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useRealData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';

async function generate(name: string, rank: string) {
  const form = within(await screen.findByRole('form', { name: 'Generate a Pokémon' }, LOAD_WAIT));
  await userEvent.type(form.getByLabelText('Pokémon'), name);
  await userEvent.selectOptions(form.getByLabelText('Rank'), rank);
  await userEvent.click(form.getByRole('button', { name: 'Generate' }));
  await screen.findByRole('button', { name: 'Send to Box' }, LOAD_WAIT);
}

/** Loading Mewtwo and every move from the real dataset is slow under a full parallel run. */
const REAL_TEST_TIMEOUT_MS = 30_000;
const LOAD_WAIT = { timeout: 10_000 };

describe('the GM generator screen (real dataset)', () => {
  useRealData();

  it(
    'says when attribute points can’t be spent',
    async () => {
      // Every Legendary has each attribute at its max, so below Champion nothing can be spent.
      await renderApp('#/gm');
      await userEvent.type(await screen.findByLabelText('Pokémon', {}, LOAD_WAIT), 'Mewtwo');
      await userEvent.selectOptions(screen.getByLabelText('Rank'), 'Ace');
      await userEvent.click(screen.getByRole('button', { name: 'Generate' }));
      expect(await screen.findByRole('heading', { name: 'Mewtwo' }, LOAD_WAIT)).toBeInTheDocument();
      expect(screen.getByText('Every attribute is at its limit.')).toBeInTheDocument();
      expect(
        screen.getByRole('heading', { name: 'Attributes 10 points left' }),
      ).toBeInTheDocument();
    },
    REAL_TEST_TIMEOUT_MS,
  );

  it(
    'a switch form arrives in the Box as its normal form',
    async () => {
      // Colton, 2026-12-17: like a Mega.
      seedSave({ pokemon: [] });
      await renderApp('#/gm');
      await generate('Groudon (Primal Form)', 'Champion');
      await userEvent.click(screen.getByRole('button', { name: 'Send to Box' }));
      await waitFor(async () => expect((await readSave()).pokemon).toHaveLength(1), LOAD_WAIT);
      expect((await readSave()).pokemon[0].speciesId).toBe('groudon');
    },
    REAL_TEST_TIMEOUT_MS,
  );

  it(
    'Ultra Burst asks whether to send Dusk Mane or Dawn Wings',
    async () => {
      // Colton, 2026-12-17: the app asks which one.
      seedSave({ pokemon: [] });
      await renderApp('#/gm');
      await generate('Necrozma (Ultra Burst Form)', 'Master');
      await userEvent.click(screen.getByRole('button', { name: 'Send to Box' }));
      const choice = within(
        await screen.findByRole('group', { name: 'Send to the Box as' }, LOAD_WAIT),
      );
      expect(choice.getByRole('button', { name: 'Necrozma (Dusk Mane Form)' })).toBeInTheDocument();
      expect((await readSave()).pokemon).toHaveLength(0);
      await userEvent.click(choice.getByRole('button', { name: 'Necrozma (Dawn Wings Form)' }));
      await waitFor(async () => expect((await readSave()).pokemon).toHaveLength(1), LOAD_WAIT);
      expect((await readSave()).pokemon[0].speciesId).toBe('necrozma-dawn-wings-form');
      expect(screen.queryByRole('group', { name: 'Send to the Box as' })).toBeNull();
    },
    REAL_TEST_TIMEOUT_MS,
  );
});
