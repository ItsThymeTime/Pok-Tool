import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave } from '../test/save';

describe('Options', () => {
  useFixtureData();

  it('the gear opens Options', async () => {
    await renderApp('#/dex');
    await userEvent.click(await screen.findByRole('link', { name: 'Options' }));
    expect(window.location.hash).toBe('#/options');
    expect(await screen.findByRole('group', { name: 'Defense (p.27)' })).toBeInTheDocument();
  });

  it('defaults are option 1 and lethal off', async () => {
    await renderApp('#/options');
    expect(await screen.findByRole('radio', { name: /^Option 1/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /^Option 2/ })).not.toBeChecked();
    expect(
      screen.getByRole('checkbox', { name: 'Lethal damage (optional rule, p.27)' }),
    ).not.toBeChecked();
  });

  it('choosing option 2 is saved', async () => {
    await renderApp('#/options');
    await userEvent.click(await screen.findByRole('radio', { name: /^Option 2/ }));
    expect(screen.getByRole('radio', { name: /^Option 2/ })).toBeChecked();
    await waitFor(async () => expect((await readSave()).options.defense).toBe('vitality-insight'));
  });

  it('lethal damage toggles and is saved', async () => {
    await renderApp('#/options');
    const box = await screen.findByRole('checkbox', {
      name: 'Lethal damage (optional rule, p.27)',
    });
    await userEvent.click(box);
    expect(box).toBeChecked();
    await waitFor(async () => expect((await readSave()).options.lethalDamage).toBe(true));
    await userEvent.click(box);
    await waitFor(async () => expect((await readSave()).options.lethalDamage).toBe(false));
  });
});
