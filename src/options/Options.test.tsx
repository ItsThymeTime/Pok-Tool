import { screen, waitFor, within } from '@testing-library/react';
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

  it('About credits Pokérole and the dataset, with the data version', async () => {
    await renderApp('#/options');
    const about = within(await screen.findByRole('region', { name: 'About' }));
    expect(about.getByRole('link', { name: 'Pokérole Project' })).toHaveAttribute(
      'href',
      'https://www.pokeroleproject.com/',
    );
    expect(about.getByRole('link', { name: 'Pokérole Dataset' })).toHaveAttribute(
      'href',
      'https://github.com/Pokerole-Software-Development/Pokerole-Data',
    );
    // The fixture data is built from commit "testsha".
    expect(about.getByRole('link', { name: 'testsha' })).toHaveAttribute(
      'href',
      'https://github.com/Pokerole-Software-Development/Pokerole-Data/tree/testsha',
    );
    expect(about.getByText(/11 Pokémon/)).toBeInTheDocument();
    expect(about.getByText(/isn't affiliated with or endorsed by/)).toBeInTheDocument();
  });

  it('About comes after the options', async () => {
    await renderApp('#/options');
    const about = await screen.findByRole('region', { name: 'About' });
    const defense = screen.getByRole('group', { name: 'Defense (p.27)' });
    expect(defense.compareDocumentPosition(about) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
