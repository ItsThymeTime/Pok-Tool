import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';

describe('device shell', () => {
  useFixtureData();

  beforeEach(() => {
    window.location.hash = '';
  });

  it('shows the PokéTool brand', async () => {
    await renderApp('#/');
    expect(screen.getByText('PokéTool')).toBeInTheDocument();
  });

  it('shows the four device buttons', async () => {
    await renderApp('#/');
    for (const name of ['Dex', 'Box', 'GM']) {
      expect(screen.getByRole('link', { name })).toBeInTheDocument();
    }
    // Dice opens the drawer over the current screen instead of going to a page.
    expect(screen.getByRole('button', { name: 'Dice' })).toBeInTheDocument();
  });

  it('redirects / to the Pokédex', async () => {
    await renderApp('#/');
    expect(await screen.findByRole('heading', { name: /Pokédex/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dex' })).toHaveAttribute('aria-current', 'page');
  });

  it('navigates to Box', async () => {
    await renderApp('#/');
    await userEvent.click(screen.getByRole('link', { name: 'Box' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Box' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/box');
  });

  it('opens GM tools directly by URL', async () => {
    await renderApp('#/gm');
    expect(await screen.findByRole('heading', { name: /GM tools/ })).toBeInTheDocument();
  });

  it('has the Roll dice tab', async () => {
    await renderApp('#/');
    expect(screen.getByRole('button', { name: /Roll dice/ })).toBeInTheDocument();
  });
});
