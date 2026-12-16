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

describe('saveSchema: battle forms', () => {
  const battleForm = {
    kind: 'mega' as const,
    base: {
      speciesId: 'aegislash',
      speciesName: 'Aegislash',
      attributePoints: { Strength: 1, Dexterity: 0, Vitality: 0, Special: 0, Insight: 0 },
      ability: 'Stance Change',
    },
    baseTrack: { damage: 2, lethalDamage: 0, willSpent: 1, statuses: ['Poison' as const] },
    stayPending: true,
  };

  it('a save from before battle forms loads unchanged', () => {
    const { battleBondLead: _, ...older } = createTrainer();
    const parsed = saveSchema.parse({ ...emptySave(), pokemon: [sheet()], trainer: older });
    expect(parsed.trainer?.battleBondLead).toBeNull();
    expect(parsed.pokemon[0]).not.toHaveProperty('battleForm');
  });

  it('a sheet in a battle form round-trips', () => {
    const save = { ...emptySave(), pokemon: [{ ...sheet(), battleForm }] };
    expect(saveSchema.parse(save).pokemon[0].battleForm).toEqual(battleForm);
    const shared = { ...battleForm, kind: 'crown' as const, baseTrack: null };
    const save2 = { ...emptySave(), pokemon: [{ ...sheet(), battleForm: shared }] };
    expect(saveSchema.parse(save2).pokemon[0].battleForm).toEqual(shared);
  });

  it('a battle form of an unknown kind is refused', () => {
    const save = {
      ...emptySave(),
      pokemon: [{ ...sheet(), battleForm: { ...battleForm, kind: 'gmax' } }],
    };
    expect(saveSchema.safeParse(save).success).toBe(false);
  });

  it('a trainer keeps its Battle Bond lead', () => {
    const trainer = { ...createTrainer(), battleBondLead: 'u1' };
    expect(saveSchema.parse({ ...emptySave(), trainer }).trainer?.battleBondLead).toBe('u1');
  });
});

describe('saveSchema: box names', () => {
  it('a save without box names loads', () => {
    expect(saveSchema.parse(emptySave())).not.toHaveProperty('boxNames');
  });

  it('box names round-trip', () => {
    const boxNames = ['', 'Fire types'];
    expect(saveSchema.parse({ ...emptySave(), boxNames }).boxNames).toEqual(boxNames);
  });
});

describe('saveSchema: backup dates', () => {
  it('a save without backup dates loads', () => {
    expect(saveSchema.parse(emptySave())).not.toHaveProperty('backup');
  });

  it('backup dates round-trip', () => {
    const backup = {
      exportedAt: '2026-12-01T10:00:00.000Z',
      changedAt: '2026-12-02T10:00:00.000Z',
      snoozedUntil: '2026-12-20T10:00:00.000Z',
    };
    expect(saveSchema.parse({ ...emptySave(), backup }).backup).toEqual(backup);
  });
});
