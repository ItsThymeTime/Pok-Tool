import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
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
    await openRoller();
    for (let i = 0; i <= DICE_HISTORY_LIMIT; i++) await roll();
    expect(items()).toHaveLength(DICE_HISTORY_LIMIT);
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
