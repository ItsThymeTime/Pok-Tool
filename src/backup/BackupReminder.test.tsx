import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTrainer } from '../game/trainerSheet';
import { defaultSaveStore } from '../save/store';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';
import { files } from './download';

const OLD = '2026-01-05T12:00:00.000Z';
const REMINDER = "You have changes that aren't backed up.";

describe('the backup reminder', () => {
  useFixtureData();
  const download = vi.spyOn(files, 'download');
  beforeEach(() => void download.mockReset().mockImplementation(() => {}));

  it('shows on the Box when changes are old, and exporting clears it', async () => {
    seedSave({ trainer: createTrainer(), backup: { changedAt: OLD } });
    await renderApp('#/box');
    expect(await screen.findByText(REMINDER)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Export everything' }));
    await waitFor(() => expect(screen.queryByText(REMINDER)).not.toBeInTheDocument());
    expect(download).toHaveBeenCalledTimes(1);
  });

  it('Later hides it and saves the snooze', async () => {
    seedSave({ trainer: createTrainer(), backup: { changedAt: OLD } });
    await renderApp('#/box');
    await userEvent.click(await screen.findByRole('button', { name: 'Later' }));
    expect(screen.queryByText(REMINDER)).not.toBeInTheDocument();
    await waitFor(async () => {
      const { backup } = await readSave();
      expect(backup?.changedAt).toBe(OLD);
      expect(Date.parse(backup!.snoozedUntil!)).toBeGreaterThan(Date.now());
    });
  });

  it('is not shown for recent changes, and nothing is written', async () => {
    seedSave({ trainer: createTrainer(), backup: { changedAt: new Date().toISOString() } });
    const write = vi.spyOn(defaultSaveStore(), 'save');
    await renderApp('#/box');
    expect(await screen.findByRole('link', { name: 'Export / Import' })).toBeInTheDocument();
    expect(screen.queryByText(REMINDER)).not.toBeInTheDocument();
    expect(write).not.toHaveBeenCalled();
  });
});
