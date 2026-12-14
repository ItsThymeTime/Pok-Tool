import { describe, expect, it } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { battleBondLevel, bondHolder, bondStandings, bondTies } from './bond';
import { createSheet, type PokemonSheet, type Slot } from './pokemonSheet';

describe('battleBondLevel', () => {
  it.each([
    [2, 2, 0],
    [3, 3, 1],
    [4, 3, 2],
    [5, 4, 4],
    [5, 5, 5],
    [5, 3, 2],
  ])('(%i, %i) is level %i', (happiness, loyalty, level) => {
    expect(battleBondLevel(happiness, loyalty)).toBe(level);
  });
});

describe('party Battle Bond', () => {
  const species = {
    _id: 'snover',
    Name: 'Snover',
    Ability1: '',
    Ability2: '',
    HiddenAbility: '',
    EventAbilities: '',
  } as unknown as PokemonRecord;
  let n = 0;
  const mon = (happiness: number, loyalty: number, slot: Slot = { area: 'party', index: n }) => ({
    ...createSheet(species, 'Rookie', `u${n++}`, slot),
    happiness,
    loyalty,
  });
  const party = (...levels: [number, number][]) => {
    n = 0;
    return levels.map(([h, l]) => mon(h, l));
  };
  const levels = (pokemon: PokemonSheet[], lead: string | null = null) => {
    const s = bondStandings(pokemon, lead);
    return pokemon.map((p) => s[p.uid].level);
  };

  it('the holder keeps the top level and the rest are capped one below', () => {
    const p = party([4, 4], [4, 4], [4, 3]);
    expect(levels(p)).toEqual([3, 2, 2]);
    const s = bondStandings(p, null);
    expect(s.u1).toEqual({ level: 2, uncapped: 3, inBox: false, cappedBy: 'u0' });
    expect(s.u2.cappedBy).toBeNull();
    expect(s.u0.cappedBy).toBeNull();
  });

  it('the lead picks who holds a tie', () => {
    const p = party([4, 4], [4, 4], [4, 3]);
    expect(levels(p, 'u1')).toEqual([2, 3, 2]);
    expect(bondHolder(p, 'u1')).toEqual({ uid: 'u1', level: 3 });
  });

  it('a lead not tied at the top, or not in the party, is ignored', () => {
    const p = party([4, 4], [4, 4], [4, 3]);
    expect(levels(p, 'u2')).toEqual([3, 2, 2]);
    expect(levels(p, 'gone')).toEqual([3, 2, 2]);
  });

  it('a boxed Pokémon keeps its own level', () => {
    const p = party([5, 5]);
    const boxed = mon(5, 5, { area: 'box', box: 0, index: 0 });
    const s = bondStandings([...p, boxed], null);
    expect(s[boxed.uid]).toEqual({ level: 5, uncapped: 5, inBox: true, cappedBy: null });
  });

  it('nobody bonded means no cap', () => {
    const p = party([2, 2], [1, 1]);
    expect(levels(p)).toEqual([0, 0]);
    expect(bondHolder(p, null)).toBeNull();
    expect(bondTies(p)).toEqual([]);
  });

  it('a cap never goes below 0', () => {
    expect(levels(party([3, 3], [3, 3], [2, 2]))).toEqual([1, 0, 0]);
  });

  it('bondTies lists the party at the top level in party order', () => {
    const p = party([5, 5], [4, 4], [5, 5]);
    const reordered = [p[2], p[1], p[0]];
    expect(bondTies(reordered)).toEqual(['u0', 'u2']);
  });
});
