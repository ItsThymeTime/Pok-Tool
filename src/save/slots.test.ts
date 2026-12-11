import { describe, expect, it } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet, type Slot } from '../game/pokemonSheet';
import { BOX_COUNT, BOX_SLOTS, PARTY_SIZE } from '../rules';
import { firstFreeSlot, slotLabel } from './slots';

const species = {
  _id: 'snover',
  Name: 'Snover',
  Ability1: 'Snow Warning',
  Ability2: '',
  HiddenAbility: '',
  EventAbilities: '',
} as unknown as PokemonRecord;

const at = (slot: Slot, n: number): PokemonSheet => createSheet(species, 'Starter', `u${n}`, slot);
const party = (count: number) =>
  Array.from({ length: count }, (_, i) => at({ area: 'party', index: i }, i));
const boxes = () =>
  Array.from({ length: BOX_COUNT * BOX_SLOTS }, (_, i) =>
    at({ area: 'box', box: Math.floor(i / BOX_SLOTS), index: i % BOX_SLOTS }, PARTY_SIZE + i),
  );

describe('slots', () => {
  it('first free slot fills the party first', () => {
    expect(firstFreeSlot([])).toEqual({ area: 'party', index: 0 });
    // A gap is filled before the next slot.
    const gap = party(3).filter((p) => p.slot.index !== 1);
    expect(firstFreeSlot(gap)).toEqual({ area: 'party', index: 1 });
  });

  it('then Box 1 slot 0 when the party is full', () => {
    expect(firstFreeSlot(party(PARTY_SIZE))).toEqual({ area: 'box', box: 0, index: 0 });
  });

  it('null when party and all 3 boxes are full', () => {
    const all = [...party(PARTY_SIZE), ...boxes()];
    expect(all).toHaveLength(96);
    expect(firstFreeSlot(all)).toBeNull();
    // Freeing the last slot of the last box makes room again.
    expect(firstFreeSlot(all.slice(0, -1))).toEqual({
      area: 'box',
      box: BOX_COUNT - 1,
      index: BOX_SLOTS - 1,
    });
  });

  it('slotLabel gives Party and Box N', () => {
    expect(slotLabel({ area: 'party', index: 3 })).toBe('Party');
    expect(slotLabel({ area: 'box', box: 1, index: 0 })).toBe('Box 2');
  });
});
