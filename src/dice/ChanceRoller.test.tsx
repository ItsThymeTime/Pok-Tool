import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDice, type RollPreset } from './DiceContext';
import { DiceDrawer } from './DiceDrawer';
import { DiceProvider } from './DiceProvider';

function Opener({ preset }: { preset?: RollPreset }) {
  const { open } = useDice();
  return (
    <button type="button" onClick={() => open(preset)}>
      Open roller
    </button>
  );
}

/** The next dice rolled show these random values (k/6 + 0.01 → face k + 1). */
const nextFaces = (...faces: number[]) => {
  const spy = vi.spyOn(Math, 'random');
  for (const f of faces) spy.mockReturnValueOnce((f - 1) / 6 + 0.01);
};

async function openChanceDice() {
  render(
    <DiceProvider>
      <Opener preset={{ pool: 4 }} />
      <DiceDrawer />
    </DiceProvider>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Open roller' }));
  await userEvent.click(screen.getByRole('tab', { name: 'Chance dice' }));
}

const result = () => screen.getByRole('status');

afterEach(() => vi.restoreAllMocks());

describe('chance dice', () => {
  it('triggers when any die shows a 6', async () => {
    await openChanceDice();
    await userEvent.click(screen.getByRole('button', { name: '3' }));
    nextFaces(1, 6, 2);
    await userEvent.click(screen.getByRole('button', { name: 'Roll' }));
    expect(result()).toHaveTextContent('Triggered!');
    const dice = within(result()).getAllByRole('listitem');
    expect(dice.map((d) => d.textContent)).toEqual(['1', '6', '2']);
    expect(dice.filter((d) => d.hasAttribute('data-hit'))).toHaveLength(1);
  });

  it('has no effect without a 6', async () => {
    await openChanceDice();
    await userEvent.click(screen.getByRole('button', { name: '3' }));
    nextFaces(5, 5, 5);
    await userEvent.click(screen.getByRole('button', { name: 'Roll' }));
    expect(result()).toHaveTextContent('No effect');
    expect(screen.getByLabelText('Number of chance dice')).toHaveValue(3);
  });

  it('goes back to the pool roller when another screen opens it with a pool', async () => {
    await openChanceDice();
    nextFaces(1);
    await userEvent.click(screen.getByRole('button', { name: 'Roll' }));
    await userEvent.click(screen.getByRole('button', { name: 'Open roller' }));
    expect(screen.getByRole('tab', { name: 'Pool' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText('Number of dice')).toHaveValue(4);
  });
});
