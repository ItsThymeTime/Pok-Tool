import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';

const drawer = () => screen.queryByRole('dialog', { name: 'Dice' });

describe('dice drawer', () => {
  useFixtureData();

  it('opens and closes from the Roll dice tab', async () => {
    await renderApp('#/dex');
    const tab = screen.getByRole('button', { name: /Roll dice/ });
    await userEvent.click(tab);
    expect(drawer()).toBeInTheDocument();
    await userEvent.click(tab);
    expect(drawer()).not.toBeInTheDocument();
  });

  it('opens from the Dice device button', async () => {
    await renderApp('#/dex');
    const button = screen.getByRole('button', { name: 'Dice' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(button);
    expect(drawer()).toBeInTheDocument();
    expect(button).toHaveAttribute('aria-expanded', 'true');
  });

  it('closes on Escape and gives focus back to the button that opened it', async () => {
    await renderApp('#/dex');
    const tab = screen.getByRole('button', { name: /Roll dice/ });
    await userEvent.click(tab);
    expect(drawer()).toContainElement(document.activeElement as HTMLElement);
    await userEvent.keyboard('{Escape}');
    expect(drawer()).not.toBeInTheDocument();
    expect(document.activeElement).toBe(tab);
  });

  it('moves focus into the drawer without scrolling the screen behind it', async () => {
    // The drawer starts its slide below the glass; a plain focus() there scrolls the
    // glass frame to show it, which bounces the whole screen.
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    await renderApp('#/dex');
    await userEvent.click(screen.getByRole('button', { name: /Roll dice/ }));
    const intoDrawer = focus.mock.contexts.findIndex((el) => drawer()?.contains(el as Node));
    expect(intoDrawer).toBeGreaterThanOrEqual(0);
    expect(focus.mock.calls[intoDrawer][0]).toEqual({ preventScroll: true });
    focus.mockRestore();
  });

  it('closes from its Close button', async () => {
    await renderApp('#/dex');
    await userEvent.click(screen.getByRole('button', { name: /Roll dice/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Close dice' }));
    expect(drawer()).not.toBeInTheDocument();
  });

  it('has no page of its own: #/dice goes to the Pokédex', async () => {
    await renderApp('#/dice');
    expect(await screen.findByRole('heading', { name: /Pokédex/ })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/dex');
  });
});
