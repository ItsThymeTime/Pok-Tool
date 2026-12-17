import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet, type Slot } from '../game/pokemonSheet';
import { BOX_SLOTS, PARTY_SIZE, type Rank } from '../rules';
import { defaultSaveStore } from '../save/store';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { seedSave } from '../test/save';

describe('the Box screen', () => {
  const data = useFixtureData();
  const snover = () =>
    JSON.parse(readFileSync(`${data.outDir}/pokemon/snover.json`, 'utf8')) as PokemonRecord;
  const mon = (uid: string, nickname: string, slot: Slot, rank: Rank = 'Rookie'): PokemonSheet => ({
    ...createSheet(snover(), rank, uid, slot),
    nickname,
  });

  it('the party lists members in order with empty slots', async () => {
    seedSave({
      pokemon: [
        mon('b', 'Second', { area: 'party', index: 1 }),
        mon('a', 'First', { area: 'party', index: 0 }),
      ],
    });
    await renderApp('#/box');
    const party = within(await screen.findByRole('region', { name: 'Party' }));
    const expected = [
      'First, Rookie',
      'Second, Rookie',
      ...Array.from({ length: PARTY_SIZE - 2 }, (_, i) => `Empty party slot ${i + 3}`),
    ];
    const buttons = party.getAllByRole('button');
    expect(buttons).toHaveLength(expected.length);
    buttons.forEach((b, i) => expect(b).toHaveAccessibleName(expected[i]));
  });

  it('the grid shows Box 1 with 30 slots', async () => {
    seedSave({ pokemon: [mon('f', 'Frosty', { area: 'box', box: 0, index: 4 }, 'Starter')] });
    await renderApp('#/box');
    const box = within(await screen.findByRole('region', { name: 'Box 1' }));
    const cells = box.getAllByRole('button', { name: /slot|,/ });
    expect(cells).toHaveLength(BOX_SLOTS);
    expect(cells[4]).toHaveAccessibleName('Frosty, Starter');
    expect(cells[0]).toHaveAccessibleName('Empty slot 1');
  });

  it('Next box and Previous box switch boxes and wrap', async () => {
    seedSave({ pokemon: [mon('a', 'First', { area: 'party', index: 0 })] });
    await renderApp('#/box');
    await screen.findByRole('region', { name: 'Box 1' });
    await userEvent.click(screen.getByRole('button', { name: 'Next box' }));
    expect(await screen.findByRole('region', { name: 'Box 2' })).toBeInTheDocument();
    expect(window.location.hash).toContain('box=2');
    await userEvent.click(screen.getByRole('button', { name: 'Previous box' }));
    await userEvent.click(screen.getByRole('button', { name: 'Previous box' }));
    expect(await screen.findByRole('region', { name: 'Box 3' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Next box' }));
    expect(await screen.findByRole('region', { name: 'Box 1' })).toBeInTheDocument();
  });

  it('two quick taps on Previous box move two boxes', async () => {
    seedSave({ pokemon: [mon('a', 'First', { area: 'party', index: 0 })] });
    await renderApp('#/box?box=2');
    await screen.findByRole('region', { name: 'Box 2' });
    const previous = screen.getByRole('button', { name: 'Previous box' });
    // Both clicks land before React re-renders, so the second can't read the new box from the screen.
    previous.click();
    previous.click();
    expect(await screen.findByRole('region', { name: 'Box 3' })).toBeInTheDocument();
    expect(window.location.hash).toContain('box=3');
  });

  it('the box param opens that box', async () => {
    seedSave({ pokemon: [mon('a', 'First', { area: 'party', index: 0 })] });
    await renderApp('#/box?box=3');
    expect(await screen.findByRole('region', { name: 'Box 3' })).toBeInTheDocument();
  });

  it('an out-of-range box param opens Box 1', async () => {
    seedSave({ pokemon: [mon('a', 'First', { area: 'party', index: 0 })] });
    await renderApp('#/box?box=9');
    expect(await screen.findByRole('region', { name: 'Box 1' })).toBeInTheDocument();
  });

  it('a missing species shows its saved name', async () => {
    const gone = {
      ...mon('g', '', { area: 'box', box: 0, index: 0 }),
      speciesId: 'nope',
      speciesName: 'Oldmon',
    };
    seedSave({ pokemon: [gone] });
    await renderApp('#/box');
    const box = within(await screen.findByRole('region', { name: 'Box 1' }));
    expect(box.getByRole('button', { name: 'Oldmon, Rookie' })).toHaveTextContent('Oldmon');
  });

  it('a party with gaps shows packed and the save is not written', async () => {
    seedSave({
      pokemon: [
        mon('a', 'First', { area: 'party', index: 0 }),
        mon('d', 'Fourth', { area: 'party', index: 3 }),
      ],
    });
    const save = vi.spyOn(defaultSaveStore(), 'save');
    await renderApp('#/box');
    const party = within(await screen.findByRole('region', { name: 'Party' }));
    const buttons = party.getAllByRole('button');
    expect(buttons[0]).toHaveAccessibleName('First, Rookie');
    expect(buttons[1]).toHaveAccessibleName('Fourth, Rookie');
    expect(buttons[2]).toHaveAccessibleName('Empty party slot 3');
    expect(save).not.toHaveBeenCalled();
  });
});
