import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet, type Slot } from '../game/pokemonSheet';
import { PARTY_SIZE, type Rank } from '../rules';
import { defaultSaveStore } from '../save/store';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';

/** A stand-in for the browser's DataTransfer, which jsdom lacks. */
function dataTransfer() {
  const data = new Map<string, string>();
  return {
    setData: (type: string, value: string) => data.set(type, value),
    getData: (type: string) => data.get(type) ?? '',
    effectAllowed: 'all',
    dropEffect: 'move',
  };
}

describe('moving Pokémon on the Box screen', () => {
  const data = useFixtureData();
  const snover = () =>
    JSON.parse(readFileSync(`${data.outDir}/pokemon/snover.json`, 'utf8')) as PokemonRecord;
  const mon = (
    uid: string,
    nickname: string,
    slot: Slot,
    rank: Rank = 'Starter',
  ): PokemonSheet => ({
    ...createSheet(snover(), rank, uid, slot),
    nickname,
  });
  const slotOf = async (uid: string) => (await readSave()).pokemon.find((p) => p.uid === uid)?.slot;
  const partyRegion = () => within(screen.getByRole('region', { name: 'Party' }));

  it('tapping selects and shows Open sheet', async () => {
    seedSave({ pokemon: [mon('f', 'Frosty', { area: 'box', box: 0, index: 0 })] });
    await renderApp('#/box');
    expect(
      await screen.findByText('Tap a Pokémon to select it, then tap a slot to move it there.'),
    ).toBeInTheDocument();
    const frosty = screen.getByRole('button', { name: 'Frosty, Starter' });
    expect(frosty).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(frosty);
    expect(frosty).toHaveAttribute('aria-pressed', 'true');
    const bar = within(screen.getByRole('region', { name: 'Selected' }));
    expect(bar.getByText('Frosty · Starter')).toBeInTheDocument();
    expect(bar.getByRole('link', { name: 'Open sheet' })).toHaveAttribute(
      'href',
      '#/box/pokemon/f',
    );
  });

  it('Cancel and a second tap deselect', async () => {
    seedSave({ pokemon: [mon('f', 'Frosty', { area: 'box', box: 0, index: 0 })] });
    await renderApp('#/box');
    const frosty = await screen.findByRole('button', { name: 'Frosty, Starter' });
    await userEvent.click(frosty);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('region', { name: 'Selected' })).toBeNull();
    await userEvent.click(frosty);
    await userEvent.click(frosty);
    expect(screen.queryByRole('region', { name: 'Selected' })).toBeNull();
    expect(frosty).toHaveAttribute('aria-pressed', 'false');
  });

  it('tapping an empty slot with nothing selected does nothing', async () => {
    seedSave({ pokemon: [mon('f', 'Frosty', { area: 'box', box: 0, index: 0 })] });
    const save = vi.spyOn(defaultSaveStore(), 'save');
    await renderApp('#/box');
    await userEvent.click(await screen.findByRole('button', { name: 'Empty slot 2' }));
    expect(screen.queryByRole('region', { name: 'Selected' })).toBeNull();
    expect(save).not.toHaveBeenCalled();
  });

  it('tap a Pokémon then an empty slot moves it', async () => {
    seedSave({ pokemon: [mon('f', 'Frosty', { area: 'box', box: 0, index: 0 })] });
    await renderApp('#/box');
    await userEvent.click(await screen.findByRole('button', { name: 'Frosty, Starter' }));
    await userEvent.click(screen.getByRole('button', { name: 'Empty slot 7' }));
    await waitFor(async () => expect(await slotOf('f')).toEqual({ area: 'box', box: 0, index: 6 }));
    expect(screen.getAllByRole('button', { name: /^Frosty/ })[0]).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.queryByRole('region', { name: 'Selected' })).toBeNull();
  });

  it('tapping another Pokémon swaps them', async () => {
    seedSave({
      pokemon: [
        mon('a', 'Ace', { area: 'party', index: 0 }),
        mon('b', 'Bee', { area: 'box', box: 0, index: 2 }),
      ],
    });
    await renderApp('#/box');
    await userEvent.click(await screen.findByRole('button', { name: 'Ace, Starter' }));
    await userEvent.click(screen.getByRole('button', { name: 'Bee, Starter' }));
    await waitFor(async () => expect(await slotOf('a')).toEqual({ area: 'box', box: 0, index: 2 }));
    expect(await slotOf('b')).toEqual({ area: 'party', index: 0 });
    expect(partyRegion().getByRole('button', { name: 'Bee, Starter' })).toBeInTheDocument();
  });

  it('the selection survives switching boxes', async () => {
    seedSave({ pokemon: [mon('f', 'Frosty', { area: 'box', box: 0, index: 0 })] });
    await renderApp('#/box');
    await userEvent.click(await screen.findByRole('button', { name: 'Frosty, Starter' }));
    await userEvent.click(screen.getByRole('button', { name: 'Next box' }));
    await screen.findByRole('region', { name: 'Box 2' });
    expect(screen.getByRole('region', { name: 'Selected' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Empty slot 1' }));
    await waitFor(async () => expect(await slotOf('f')).toEqual({ area: 'box', box: 1, index: 0 }));
  });

  it('a full party refuses and says so', async () => {
    const party = Array.from({ length: PARTY_SIZE }, (_, index) =>
      mon(`p${index}`, `P${index}`, { area: 'party', index }),
    );
    seedSave({ pokemon: [...party, mon('f', 'Frosty', { area: 'box', box: 0, index: 0 })] });
    const save = vi.spyOn(defaultSaveStore(), 'save');
    await renderApp('#/box');
    await userEvent.click(await screen.findByRole('button', { name: 'Frosty, Starter' }));
    // A full party has no empty places, so the refusal comes from a drop past the end.
    const frosty = screen.getByRole('button', { name: 'Frosty, Starter' });
    const transfer = dataTransfer();
    fireEvent.dragStart(frosty, { dataTransfer: transfer });
    fireEvent.dragOver(partyRegion().getByRole('list'), { dataTransfer: transfer });
    fireEvent.drop(partyRegion().getByRole('list'), { dataTransfer: transfer });
    expect(await screen.findByText(`The party is full (${PARTY_SIZE}).`)).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByRole('region', { name: 'Selected' })).toBeInTheDocument();
  });

  it('the last party member can go to a box', async () => {
    seedSave({ pokemon: [mon('a', 'Ace', { area: 'party', index: 0 })] });
    await renderApp('#/box');
    await userEvent.click(await screen.findByRole('button', { name: 'Ace, Starter' }));
    await userEvent.click(screen.getByRole('button', { name: 'Empty slot 1' }));
    await waitFor(() =>
      expect(partyRegion().getAllByRole('button', { name: /^Empty party slot/ })).toHaveLength(
        PARTY_SIZE,
      ),
    );
    expect(await slotOf('a')).toEqual({ area: 'box', box: 0, index: 0 });
  });

  it('dragging onto a slot moves it', async () => {
    seedSave({ pokemon: [mon('f', 'Frosty', { area: 'box', box: 0, index: 0 })] });
    await renderApp('#/box');
    const frosty = await screen.findByRole('button', { name: 'Frosty, Starter' });
    expect(frosty).toHaveAttribute('draggable', 'true');
    const transfer = dataTransfer();
    fireEvent.dragStart(frosty, { dataTransfer: transfer });
    const target = screen.getByRole('button', { name: 'Empty slot 3' });
    fireEvent.dragOver(target, { dataTransfer: transfer });
    fireEvent.drop(target, { dataTransfer: transfer });
    await waitFor(async () => expect(await slotOf('f')).toEqual({ area: 'box', box: 0, index: 2 }));
  });
});
