import { describe, expect, it } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet, type Slot } from '../game/pokemonSheet';
import { BOX_COUNT, BOX_SLOTS, PARTY_SIZE } from '../rules';
import { boxName, firstFreeSlot, movePokemonTo, partyMembers, slotLabel } from './slots';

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

describe('moving Pokémon', () => {
  const P = (index: number): Slot => ({ area: 'party', index });
  const B = (box: number, index: number): Slot => ({ area: 'box', box, index });
  const mon = (uid: string, slot: Slot): PokemonSheet => ({
    ...createSheet(species, 'Starter', uid, slot),
  });
  const moved = (pokemon: PokemonSheet[], uid: string, to: Slot): PokemonSheet[] => {
    const result = movePokemonTo(pokemon, uid, to);
    if (!result.ok) throw new Error(result.reason);
    return result.pokemon;
  };
  const slots = (pokemon: PokemonSheet[]) =>
    Object.fromEntries(pokemon.map((p) => [p.uid, p.slot]));

  it('swapping two party members', () => {
    const r = moved([mon('A', P(0)), mon('B', P(1))], 'A', P(1));
    expect(slots(r)).toEqual({ A: P(1), B: P(0) });
  });

  it('a box Pokémon swaps with a party member', () => {
    const r = moved([mon('A', P(0)), mon('C', B(0, 4))], 'C', P(0));
    expect(slots(r)).toEqual({ A: B(0, 4), C: P(0) });
  });

  it('a box Pokémon joins the end of the party', () => {
    const r = moved([mon('A', P(0)), mon('B', P(1)), mon('C', B(0, 0))], 'C', P(5));
    expect(slots(r).C).toEqual(P(2));
  });

  it('the party is full', () => {
    const full = [...party(6), mon('C', B(0, 0))];
    expect(movePokemonTo(full, 'C', P(6))).toEqual({ ok: false, reason: 'party-full' });
    const r = moved(full, 'C', P(2));
    expect(slots(r).C).toEqual(P(2));
    expect(slots(r).u2).toEqual(B(0, 0));
  });

  it('moving a party member out closes the gap', () => {
    const r = moved([mon('A', P(0)), mon('B', P(1)), mon('C', P(2))], 'B', B(1, 0));
    expect(slots(r)).toEqual({ A: P(0), C: P(1), B: B(1, 0) });
  });

  it('a party member swaps with an occupied box slot', () => {
    const r = moved([mon('A', P(0)), mon('B', P(1)), mon('D', B(0, 0))], 'A', B(0, 0));
    expect(slots(r)).toEqual({ D: P(0), B: P(1), A: B(0, 0) });
  });

  it('box to box moves and swaps keep gaps', () => {
    const start = [mon('E', B(0, 3)), mon('F', B(1, 1)), mon('A', P(0))];
    const r = moved(start, 'E', B(2, 29));
    expect(slots(r)).toEqual({ E: B(2, 29), F: B(1, 1), A: P(0) });
    expect(slots(moved(r, 'E', B(1, 1)))).toEqual({ E: B(1, 1), F: B(2, 29), A: P(0) });
  });

  it('moving onto its own slot or an unknown uid changes nothing', () => {
    const start = [mon('A', P(0)), mon('E', B(0, 3))];
    expect(moved(start, 'A', P(0))).toEqual(start);
    expect(moved(start, 'E', B(0, 3))).toEqual(start);
    expect(moved(start, 'nobody', B(0, 0))).toEqual(start);
  });

  it('a move that changes nothing returns the same list', () => {
    const start = [mon('A', P(0)), mon('B', P(1))];
    expect(moved(start, 'B', P(4))).toBe(start);
  });

  it('a party with gaps is renumbered when a move touches it', () => {
    const r = moved([mon('A', P(0)), mon('C', P(2))], 'A', P(1));
    expect(slots(r)).toEqual({ C: P(0), A: P(1) });
  });

  it('keeps the list order and changes only slots', () => {
    const start = [mon('A', P(0)), mon('B', B(0, 0))];
    const r = moved(start, 'B', P(0));
    expect(r.map((p) => p.uid)).toEqual(['A', 'B']);
    expect({ ...r[0], slot: start[0].slot }).toEqual(start[0]);
  });

  it('random moves never lose a Pokémon or share a slot', () => {
    let seed = 12345;
    const next = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % n;
    };
    const allTargets: Slot[] = [
      ...Array.from({ length: PARTY_SIZE + 1 }, (_, i) => P(i)),
      ...Array.from({ length: BOX_COUNT * BOX_SLOTS }, (_, i) =>
        B(Math.floor(i / BOX_SLOTS), i % BOX_SLOTS),
      ),
    ];
    let pokemon = [
      ...Array.from({ length: 4 }, (_, i) => mon(`p${i}`, P(i))),
      ...Array.from({ length: 6 }, (_, i) => mon(`b${i}`, B(i % BOX_COUNT, i))),
    ];
    const uids = pokemon.map((p) => p.uid).sort();
    for (let step = 0; step < 500; step++) {
      const uid = pokemon[next(pokemon.length)].uid;
      const result = movePokemonTo(pokemon, uid, allTargets[next(allTargets.length)]);
      if (result.ok) pokemon = result.pokemon;
      expect(pokemon.map((p) => p.uid).sort()).toEqual(uids);
      const keys = pokemon.map((p) => JSON.stringify(p.slot));
      expect(new Set(keys).size).toBe(keys.length);
      const partyIndexes = partyMembers(pokemon).map((p) => p.slot.index);
      expect(partyIndexes).toEqual(partyIndexes.map((_, i) => i));
      expect(partyIndexes.length).toBeLessThanOrEqual(PARTY_SIZE);
    }
  });

  it('boxName falls back to Box N', () => {
    expect(boxName(0, undefined)).toBe('Box 1');
    expect(boxName(1, ['A', '  '])).toBe('Box 2');
    expect(boxName(0, [' Fire '])).toBe('Fire');
    expect(slotLabel({ area: 'box', box: 0, index: 3 }, ['Fire'])).toBe('Fire');
    expect(slotLabel({ area: 'party', index: 0 }, ['Fire'])).toBe('Party');
  });
});
