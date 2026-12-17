import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useRealData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';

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
});
