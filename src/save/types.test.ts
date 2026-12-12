import { describe, expect, it } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet } from '../game/pokemonSheet';
import { emptySave, saveSchema } from './types';

const aegislash = {
  _id: 'aegislash',
  Name: 'Aegislash',
  Ability1: 'Stance Change',
  Ability2: '',
  HiddenAbility: '',
  EventAbilities: '',
} as unknown as PokemonRecord;

const sheet = () => createSheet(aegislash, 'Rookie', 'u1', { area: 'party', index: 0 });

describe('saveSchema', () => {
  it('keeps the builds of other forms', () => {
    const formBuilds = {
      'aegislash-blade-form': {
        attributePoints: { Strength: 2, Dexterity: 0, Vitality: 0, Special: 1, Insight: 0 },
        ability: 'Stance Change',
      },
    };
    const save = { ...emptySave(), pokemon: [{ ...sheet(), formBuilds }] };
    expect(saveSchema.parse(save).pokemon[0].formBuilds).toEqual(formBuilds);
  });

  it('still reads a save from before form builds existed', () => {
    const save = { ...emptySave(), pokemon: [sheet()] };
    expect(sheet()).not.toHaveProperty('formBuilds');
    expect(saveSchema.safeParse(save).success).toBe(true);
  });

  it('refuses a malformed form build', () => {
    const save = {
      ...emptySave(),
      pokemon: [{ ...sheet(), formBuilds: { blade: { attributePoints: {}, ability: 3 } } }],
    };
    expect(saveSchema.safeParse(save).success).toBe(false);
  });
});
