import { describe, expect, it } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet } from '../game/pokemonSheet';
import { createTrainer } from '../game/trainerSheet';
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

describe('saveSchema: the trainer', () => {
  it('a save with a trainer validates', () => {
    const trainer = createTrainer();
    expect(saveSchema.parse({ ...emptySave(), trainer }).trainer).toEqual(trainer);
  });

  it('a save without a trainer validates', () => {
    expect(saveSchema.parse(emptySave())).not.toHaveProperty('trainer');
  });

  it('a trainer saved with a licence and a concept, and without key items, still loads', () => {
    // As saved before Colton dropped League / Trainer's Licence and Concept (2026-12-12).
    const { keyItems: _, ...older } = createTrainer();
    const trainer = { ...older, league: 'Kanto', concept: 'Bug catcher' };
    const parsed = saveSchema.safeParse({ ...emptySave(), trainer });
    expect(parsed.success).toBe(true);
    expect(parsed.data?.trainer?.keyItems).toEqual([]);
    expect(parsed.data?.trainer).not.toHaveProperty('league');
    expect(parsed.data?.trainer).not.toHaveProperty('concept');
  });

  it('a trainer with an unknown skill fails validation', () => {
    const trainer = { ...createTrainer(), skills: { ...createTrainer().skills, Juggling: 1 } };
    expect(saveSchema.safeParse({ ...emptySave(), trainer }).success).toBe(false);
  });
});

describe('saveSchema: a changed potion list', () => {
  it('a saved trainer with an unknown or missing potion still loads', () => {
    // As if POTION_IDS changed after the save was written: an extra id, and one missing.
    const trainer = {
      ...createTrainer(),
      potions: { potion: 2, 'super-potion': 1, 'max-potion': 3 },
      openPotion: { potionId: 'max-potion', unitsLeft: 50 },
    };
    const parsed = saveSchema.safeParse({ ...emptySave(), trainer });
    expect(parsed.success).toBe(true);
    expect(parsed.data?.trainer?.potions).toEqual({
      potion: 2,
      'super-potion': 1,
      'hyper-potion': 0,
    });
    expect(parsed.data?.trainer?.openPotion).toBeNull();
  });

  it('an open potion that is still listed is kept', () => {
    const trainer = { ...createTrainer(), openPotion: { potionId: 'potion', unitsLeft: 1 } };
    expect(saveSchema.parse({ ...emptySave(), trainer }).trainer?.openPotion).toEqual({
      potionId: 'potion',
      unitsLeft: 1,
    });
  });
});
