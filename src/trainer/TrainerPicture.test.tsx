import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTrainer, type TrainerSheet } from '../game/trainerSheet';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';
import { shrinkPicture } from './picture';

// jsdom has no createImageBitmap or canvas, so the shrinking step is mocked.
vi.mock('./picture', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./picture')>()),
  shrinkPicture: vi.fn(),
}));

const SHRUNK = 'data:image/jpeg;base64,AAA';
const OLD = 'data:image/jpeg;base64,OLD';

function seedTrainer(changes: Partial<TrainerSheet> = {}) {
  seedSave({ trainer: { ...createTrainer(), name: 'Ash', ...changes } });
}

const savedTrainer = async () => {
  const { trainer } = await readSave();
  if (!trainer) throw new Error('no trainer saved');
  return trainer;
};

const photo = () => new File(['big image bytes'], 'ash.png', { type: 'image/png' });

describe('the trainer picture', () => {
  useFixtureData();
  beforeEach(() => vi.mocked(shrinkPicture).mockReset());

  it('uploading a picture stores the shrunk image', async () => {
    vi.mocked(shrinkPicture).mockResolvedValue(SHRUNK);
    seedTrainer();
    await renderApp('#/box/trainer');
    await userEvent.upload(await screen.findByLabelText('Picture'), photo());
    await waitFor(async () => expect((await savedTrainer()).picture).toBe(SHRUNK));
    expect(screen.getByRole('img', { name: 'Ash' })).toHaveAttribute('src', SHRUNK);
  });

  it('an unreadable picture shows a message and keeps the old one', async () => {
    vi.mocked(shrinkPicture).mockResolvedValue(null);
    seedTrainer({ picture: OLD });
    await renderApp('#/box/trainer');
    await userEvent.upload(await screen.findByLabelText('Picture'), photo());
    expect(await screen.findByText("That picture couldn't be read.")).toBeInTheDocument();
    expect((await savedTrainer()).picture).toBe(OLD);
  });

  it('Remove picture clears it', async () => {
    seedTrainer({ picture: OLD });
    await renderApp('#/box/trainer');
    await userEvent.click(await screen.findByRole('button', { name: 'Remove picture' }));
    await waitFor(async () => expect((await savedTrainer()).picture).toBeNull());
    expect(screen.queryByRole('button', { name: 'Remove picture' })).not.toBeInTheDocument();
  });

  it('the Box card shows the picture', async () => {
    seedTrainer({ picture: OLD });
    await renderApp('#/box');
    expect(await screen.findByRole('img', { name: 'Ash' })).toHaveAttribute('src', OLD);
  });
});
