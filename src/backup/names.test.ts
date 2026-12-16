import { describe, expect, it } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet } from '../game/pokemonSheet';
import { createTrainer } from '../game/trainerSheet';
import { emptySave } from '../save/types';
import { pokemonContent } from './file';
import { collectNames } from './names';

const named = (...names: string[]) =>
  names.map((Name) => ({ _id: Name.toLowerCase().replace(/ /g, '-'), Name }));

const dataset = {
  species: named('Charizard', 'Mega Charizard X', 'Rotom', 'Snover'),
  moves: named('Ember', 'Tackle'),
  abilities: named('Blaze', 'Tough Claws', 'Levitate', 'Static'),
  items: named('Charizardite X', 'Potion', 'Rope', 'Bike'),
  natures: named('Bold', 'Hardy', 'Timid'),
};

const charizard = {
  _id: 'charizard',
  Name: 'Charizard',
  Ability1: 'Blaze',
  Ability2: '',
  HiddenAbility: '',
  EventAbilities: '',
} as unknown as PokemonRecord;

const base = createSheet(charizard, 'Ace', 'u1', { area: 'party', index: 0 });
const { attributePoints } = base;

const mega: PokemonSheet = {
  ...base,
  speciesId: 'mega-charizard-x',
  speciesName: 'Mega Charizard X',
  ability: 'tough claws',
  natureId: 'bold',
  heldItem: { kind: 'item', itemId: 'charizardite-x' },
  moves: [{ moveId: 'ember' }, { moveId: 'gone-move' }],
  formBuilds: { rotom: { attributePoints, ability: 'Levitate' } },
  battleForm: {
    kind: 'mega',
    base: { speciesId: 'charizard', speciesName: 'Charizard', attributePoints, ability: 'Blaze' },
    baseTrack: null,
    stayPending: false,
  },
};

describe('collectNames', () => {
  it('names everything a save refers to, and nothing else', () => {
    const trainer = {
      ...createTrainer(),
      natureId: 'timid',
      bigPocket: [{ item: { kind: 'item' as const, itemId: 'rope' }, quantity: 1 }],
      smallPocket: [
        { item: { kind: 'item' as const, itemId: 'potion' }, quantity: 1 },
        { item: { kind: 'text' as const, text: 'Bike' }, quantity: 1 },
      ],
    };
    const names = collectNames(
      { kind: 'save', data: { ...emptySave(), pokemon: [mega], trainer } },
      dataset,
    );
    expect(names).toEqual({
      species: {
        charizard: 'Charizard',
        'mega-charizard-x': 'Mega Charizard X',
        rotom: 'Rotom',
      },
      moves: { ember: 'Ember' },
      abilities: { blaze: 'Blaze', 'tough-claws': 'Tough Claws', levitate: 'Levitate' },
      items: { 'charizardite-x': 'Charizardite X', potion: 'Potion', rope: 'Rope' },
      natures: { bold: 'Bold', timid: 'Timid' },
    });
  });

  it('a species missing from the dataset keeps its saved name', () => {
    const names = collectNames(pokemonContent(base), { ...dataset, species: [] });
    expect(names.species).toEqual({ charizard: 'Charizard' });
  });
});
