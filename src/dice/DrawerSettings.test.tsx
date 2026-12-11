import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useDice, type RollPreset } from './DiceContext';
import { DiceDrawer } from './DiceDrawer';
import { DiceProvider } from './DiceProvider';

/** Stands in for the shell's Roll dice tab and for a Phase 3 sheet. */
function Openers() {
  const { open, close } = useDice();
  const preset: RollPreset = { pool: 7, required: 2, label: 'Strength + Brawl' };
  return (
    <>
      <button type="button" onClick={() => open()}>
        Open roller
      </button>
      <button type="button" onClick={() => open(preset)}>
        Roll Strength + Brawl
      </button>
      <button type="button" onClick={close}>
        Close from outside
      </button>
    </>
  );
}

function renderDrawer() {
  render(
    <DiceProvider>
      <Openers />
      <DiceDrawer />
    </DiceProvider>,
  );
}

const reopen = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Close from outside' }));
  await userEvent.click(screen.getByRole('button', { name: 'Open roller' }));
};

describe('dice drawer settings', () => {
  it('keeps the pool, requirement, penalty and last result when closed and reopened', async () => {
    renderDrawer();
    await userEvent.click(screen.getByRole('button', { name: 'Open roller' }));
    await userEvent.click(screen.getByRole('button', { name: '6' }));
    await userEvent.selectOptions(screen.getByLabelText('Successes needed'), '3');
    await userEvent.selectOptions(screen.getByLabelText('Accuracy penalty'), '1');
    await userEvent.click(screen.getByRole('button', { name: 'Roll' }));
    await reopen();
    expect(screen.getByLabelText('Number of dice')).toHaveValue(6);
    expect(screen.getByLabelText('Successes needed')).toHaveValue('3');
    expect(screen.getByLabelText('Accuracy penalty')).toHaveValue('1');
    expect(screen.getByRole('status')).toHaveTextContent(/success/);
  });

  it("doesn't bring back a preset's label after it was edited", async () => {
    renderDrawer();
    await userEvent.click(screen.getByRole('button', { name: 'Roll Strength + Brawl' }));
    await userEvent.click(screen.getByRole('button', { name: '8' }));
    await reopen();
    expect(screen.queryByText('Strength + Brawl')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Number of dice')).toHaveValue(8);
  });

  it('keeps the Chance Dice count when switching tabs', async () => {
    renderDrawer();
    await userEvent.click(screen.getByRole('button', { name: 'Open roller' }));
    await userEvent.click(screen.getByRole('tab', { name: 'Chance dice' }));
    await userEvent.click(screen.getByRole('button', { name: '5' }));
    await userEvent.click(screen.getByRole('tab', { name: 'Pool' }));
    await userEvent.click(screen.getByRole('tab', { name: 'Chance dice' }));
    expect(screen.getByLabelText('Number of chance dice')).toHaveValue(5);
  });

  it('announces the whole result, so a repeat of the same result is read out again', async () => {
    renderDrawer();
    await userEvent.click(screen.getByRole('button', { name: 'Open roller' }));
    expect(screen.getByRole('status')).toHaveAttribute('aria-atomic', 'true');
    await userEvent.click(screen.getByRole('tab', { name: 'Chance dice' }));
    expect(screen.getByRole('status')).toHaveAttribute('aria-atomic', 'true');
  });
});
