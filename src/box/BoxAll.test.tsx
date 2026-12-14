import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet, type Slot } from '../game/pokemonSheet';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';

describe('All boxes', () => {
  const data = useFixtureData();
  const snover = () =>
    JSON.parse(readFileSync(`${data.outDir}/pokemon/snover.json`, 'utf8')) as PokemonRecord;
  const mon = (uid: string, nickname: string, slot: Slot): PokemonSheet => ({
    ...createSheet(snover(), 'Starter', uid, slot),
    nickname,
  });
  const seeded = () =>
    seedSave({
      pokemon: [
        mon('a', 'Ace', { area: 'box', box: 1, index: 0 }),
        mon('b', 'Bee', { area: 'box', box: 1, index: 9 }),
      ],
      boxNames: ['', '', 'Spare'],
    });

  it('All boxes lists every box with its count', async () => {
    seeded();
    await renderApp('#/box');
    const toggle = await screen.findByRole('button', { name: 'All boxes' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    const all = within(screen.getByRole('region', { name: 'All boxes' }));
    expect(all.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
      'Box 1, 0 / 30',
      'Box 2, 2 / 30',
      'Spare, 0 / 30',
    ]);
    expect(screen.queryByRole('region', { name: 'Box 1' })).toBeNull();
  });

  it('choosing a box opens it', async () => {
    seeded();
    await renderApp('#/box');
    await userEvent.click(await screen.findByRole('button', { name: 'All boxes' }));
    await userEvent.click(screen.getByRole('button', { name: 'Spare, 0 / 30' }));
    expect(await screen.findByRole('region', { name: 'Spare' })).toBeInTheDocument();
    expect(window.location.hash).toContain('box=3');
    expect(screen.queryByRole('region', { name: 'All boxes' })).toBeNull();
  });

  it('pressing All boxes again closes it', async () => {
    seeded();
    await renderApp('#/box?box=2');
    const toggle = await screen.findByRole('button', { name: 'All boxes' });
    await userEvent.click(toggle);
    await userEvent.click(toggle);
    expect(screen.queryByRole('region', { name: 'All boxes' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Box 2' })).toBeInTheDocument();
  });

  it('All boxes keeps the selection', async () => {
    seeded();
    await renderApp('#/box?box=2');
    await userEvent.click(await screen.findByRole('button', { name: 'Ace, Starter' }));
    await userEvent.click(screen.getByRole('button', { name: 'All boxes' }));
    await userEvent.click(screen.getByRole('button', { name: 'Spare, 0 / 30' }));
    expect(screen.getByRole('region', { name: 'Selected' })).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Empty slot 2' }));
    await waitFor(async () =>
      expect((await readSave()).pokemon.find((p) => p.uid === 'a')?.slot).toEqual({
        area: 'box',
        box: 2,
        index: 1,
      }),
    );
  });
});
