import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createTrainer } from '../game/trainerSheet';
import { defaultSaveStore } from '../save/store';
import { emptySave, type SaveData } from '../save/types';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';

describe('a trainer saved before key items', () => {
  useFixtureData();

  it('opens, with an empty Key Items list', async () => {
    // Stored exactly as the first trainer sheet wrote it: a licence and a concept, no key items.
    const { keyItems: _, ...older } = createTrainer();
    const oldSave = {
      ...emptySave(),
      trainer: { ...older, name: 'Red', league: 'Kanto', concept: 'Bug catcher' },
    };
    void defaultSaveStore().save(oldSave as unknown as SaveData);
    await renderApp('#/box/trainer');
    const panel = await screen.findByRole('region', { name: 'Badges and Key Items' });
    expect(within(panel).getByRole('group', { name: 'Key Items' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Red' })).toBeInTheDocument();
  });
});
