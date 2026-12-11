import { expect, it } from 'vitest';
import { POKEMON_TYPES, TYPE_COLORS } from './typeColors';

const EIGHTEEN_TYPES = [
  'Bug',
  'Dark',
  'Dragon',
  'Electric',
  'Fairy',
  'Fighting',
  'Fire',
  'Flying',
  'Ghost',
  'Grass',
  'Ground',
  'Ice',
  'Normal',
  'Poison',
  'Psychic',
  'Rock',
  'Steel',
  'Water',
];

it('has a color for every type', () =>
  expect(Object.keys(TYPE_COLORS).sort()).toEqual([...EIGHTEEN_TYPES].sort()));

it('lists the same types', () =>
  expect([...POKEMON_TYPES].sort()).toEqual([...EIGHTEEN_TYPES].sort()));

it('uses hex colors', () => {
  for (const color of Object.values(TYPE_COLORS)) expect(color).toMatch(/^#[0-9A-F]{6}$/i);
});
