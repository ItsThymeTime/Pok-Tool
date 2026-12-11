import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../App';

function renderApp(hash: string) {
  window.location.hash = hash;
  return render(<App />);
}

describe('device shell', () => {
  beforeEach(() => {
    window.location.hash = '';
  });

  it('shows the PokéTool brand', () => {
    renderApp('#/');
    expect(screen.getByText('PokéTool')).toBeInTheDocument();
  });

  it('shows the four device buttons', () => {
    renderApp('#/');
    for (const name of ['Dex', 'Box', 'Dice', 'GM']) {
      expect(screen.getByRole('link', { name })).toBeInTheDocument();
    }
  });

  it('redirects / to the Pokédex', async () => {
    renderApp('#/');
    expect(await screen.findByRole('heading', { name: /Pokédex/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dex' })).toHaveAttribute('aria-current', 'page');
  });

  it('navigates to Box', async () => {
    renderApp('#/');
    await userEvent.click(screen.getByRole('link', { name: 'Box' }));
    expect(await screen.findByRole('heading', { name: /Box/ })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/box');
  });

  it('opens GM tools directly by URL', async () => {
    renderApp('#/gm');
    expect(await screen.findByRole('heading', { name: /GM tools/ })).toBeInTheDocument();
  });

  it('has the Roll dice tab', () => {
    renderApp('#/');
    expect(screen.getByRole('button', { name: /Roll dice/ })).toBeInTheDocument();
  });
});
