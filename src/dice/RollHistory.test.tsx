import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { scorePool } from '../game/dice';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { useDice } from './DiceContext';
import { DiceDrawer } from './DiceDrawer';
import { DiceProvider } from './DiceProvider';
import { DICE_HISTORY_LIMIT } from './limits';

function Opener() {
  const { open } = useDice();
  return (
    <button type="button" onClick={() => open()}>
      Open roller
    </button>
  );
}

async function openRoller() {
  render(
    <DiceProvider>
      <Opener />
      <DiceDrawer />
    </DiceProvider>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Open roller' }));
}

const history = () => screen.getByRole('list', { name: 'Roll history' });
/** The history's own items (each also holds a small list of dice). */
const items = () => Array.from(history().children) as HTMLElement[];
const roll = () => userEvent.click(screen.getByRole('button', { name: 'Roll' }));

describe('roll history', () => {
  it('starts empty', async () => {
    await openRoller();
    expect(screen.getByText('No rolls yet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear history' })).not.toBeInTheDocument();
  });

  it('lists rolls newest first', async () => {
    await openRoller();
    await userEvent.click(screen.getByRole('button', { name: '2' }));
    await roll();
    await userEvent.click(screen.getByRole('tab', { name: 'Chance dice' }));
    await roll();
    expect(items()).toHaveLength(2);
    expect(items()[0]).toHaveTextContent(/^3 chance dice/);
    expect(items()[0]).toHaveTextContent(/Triggered!|No effect/);
    expect(items()[1]).toHaveTextContent(/^2 dice/);
    expect(items()[1]).toHaveTextContent(/\d+ success/);
    expect(within(items()[1]).getAllByRole('listitem')).toHaveLength(2);
  });

  it('clears', async () => {
    await openRoller();
    await roll();
    await userEvent.click(screen.getByRole('button', { name: 'Clear history' }));
    expect(screen.getByText('No rolls yet')).toBeInTheDocument();
  });

  it(`keeps the last ${DICE_HISTORY_LIMIT} rolls`, async () => {
    // Records straight into the history: rolling 51 times through the UI is too slow.
    function RecordMany() {
      const { open, record } = useDice();
      const recordMany = () => {
        open();
        for (let i = 1; i <= DICE_HISTORY_LIMIT + 1; i++) record(scorePool([4]), `Roll ${i}`);
      };
      return (
        <button type="button" onClick={recordMany}>
          Record many
        </button>
      );
    }
    render(
      <DiceProvider>
        <RecordMany />
        <DiceDrawer />
      </DiceProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Record many' }));
    expect(items()).toHaveLength(DICE_HISTORY_LIMIT);
    // Newest first; the oldest roll is the one dropped.
    expect(within(items()[0]).getByText(`Roll ${DICE_HISTORY_LIMIT + 1}`)).toBeInTheDocument();
    expect(within(items()[DICE_HISTORY_LIMIT - 1]).getByText('Roll 2')).toBeInTheDocument();
  });
});

describe('roll history across screens', () => {
  useFixtureData();

  it('is still there after closing the drawer and changing screens', async () => {
    await renderApp('#/dex');
    await userEvent.click(screen.getByRole('button', { name: /Roll dice/ }));
    await roll();
    await userEvent.click(screen.getByRole('button', { name: 'Close dice' }));
    await userEvent.click(screen.getByRole('link', { name: 'Moves' }));
    await screen.findByRole('heading', { name: /Moves/ });
    await userEvent.click(screen.getByRole('button', { name: /Roll dice/ }));
    expect(items()).toHaveLength(1);
  });
});
