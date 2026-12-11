import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDice, type RollPreset } from './DiceContext';
import { DiceDrawer } from './DiceDrawer';
import { DiceProvider } from './DiceProvider';

/** Stands in for a Phase 3 sheet: a button that opens the roller with a preset. */
function Opener({ preset }: { preset?: RollPreset }) {
  const { open } = useDice();
  return (
    <button type="button" onClick={() => open(preset)}>
      Open roller
    </button>
  );
}

async function openRoller(preset?: RollPreset) {
  render(
    <DiceProvider>
      <Opener preset={preset} />
      <DiceDrawer />
    </DiceProvider>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Open roller' }));
}

/** The next dice rolled show these random values (0.9 → 6, 0.1 → 1). */
const nextRandom = (...values: number[]) => {
  const spy = vi.spyOn(Math, 'random');
  for (const v of values) spy.mockReturnValueOnce(v);
};

const result = () => screen.getByRole('status');
const roll = () => userEvent.click(screen.getByRole('button', { name: 'Roll' }));

afterEach(() => vi.restoreAllMocks());

describe('pool roller', () => {
  it('rolls the chosen pool and counts successes', async () => {
    await openRoller();
    await userEvent.click(screen.getByRole('button', { name: '5' }));
    expect(screen.getByRole('button', { name: '5' })).toHaveAttribute('aria-pressed', 'true');
    nextRandom(0.9, 0.9, 0.9, 0.1, 0.1);
    await roll();
    expect(result()).toHaveTextContent('3 successes');
    const faces = within(result()).getAllByRole('listitem');
    expect(faces).toHaveLength(5);
    expect(faces.filter((f) => f.hasAttribute('data-hit'))).toHaveLength(3);
    expect(result()).not.toHaveTextContent(/Success\b|Failure/);
  });

  it('reports a failure and how far short', async () => {
    await openRoller();
    await userEvent.click(screen.getByRole('button', { name: '3' }));
    await userEvent.selectOptions(screen.getByLabelText('Successes needed'), '3');
    nextRandom(0.9, 0.9, 0.1);
    await roll();
    expect(result()).toHaveTextContent('2 successes');
    expect(result()).toHaveTextContent('Failure — 1 short');
  });

  it('reports a critical failure when 3 short', async () => {
    await openRoller();
    await userEvent.click(screen.getByRole('button', { name: '3' }));
    await userEvent.selectOptions(screen.getByLabelText('Successes needed'), '3');
    nextRandom(0.1, 0.1, 0.1);
    await roll();
    expect(result()).toHaveTextContent('Critical failure — 3 short');
  });

  it('takes the accuracy penalty off before checking the requirement', async () => {
    await openRoller();
    await userEvent.click(screen.getByRole('button', { name: '2' }));
    await userEvent.selectOptions(screen.getByLabelText('Successes needed'), '2');
    await userEvent.selectOptions(screen.getByLabelText('Accuracy penalty'), '1');
    nextRandom(0.9, 0.9);
    await roll();
    expect(result()).toHaveTextContent('1 success (−1 accuracy)');
    expect(result()).toHaveTextContent('Failure — 1 short');
  });

  it('lets a typed pool size be rolled', async () => {
    await openRoller();
    const dice = screen.getByLabelText('Number of dice');
    await userEvent.clear(dice);
    await userEvent.type(dice, '12');
    await roll();
    expect(within(result()).getAllByRole('listitem')).toHaveLength(12);
  });

  it('opens set up by another screen (the Phase 3 hook)', async () => {
    await openRoller({ pool: 7, required: 2, label: 'Strength + Brawl' });
    expect(screen.getByText('Strength + Brawl')).toBeInTheDocument();
    expect(screen.getByLabelText('Number of dice')).toHaveValue(7);
    expect(screen.getByLabelText('Successes needed')).toHaveValue('2');
  });
});
