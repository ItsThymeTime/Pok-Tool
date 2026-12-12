import { z } from 'zod';
import type { PokemonSheet } from '../game/pokemonSheet';
import {
  DEFAULT_OPTIONS,
  DEFENSE_OPTIONS,
  POKEMON_ATTRIBUTES,
  POKEMON_SKILLS,
  RANKS,
  SOCIAL_ATTRIBUTES,
  STATUS_CONDITIONS,
  type DefenseOption,
} from '../rules';

/** The group's optional rules. */
export interface Options {
  defense: DefenseOption;
  lethalDamage: boolean;
}

/** Everything the app keeps between visits, stored as one document. */
export interface SaveData {
  version: 1;
  options: Options;
  pokemon: PokemonSheet[];
}

/** Bump when SaveData changes shape (and add a migration). */
export const SAVE_VERSION = 1;

const slotSchema = z.discriminatedUnion('area', [
  z.object({ area: z.literal('party'), index: z.number() }),
  z.object({ area: z.literal('box'), box: z.number(), index: z.number() }),
]);

const heldItemSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('item'), itemId: z.string() }),
  z.object({ kind: z.literal('text'), text: z.string() }),
]);

const attributePointsSchema = z.record(z.enum(POKEMON_ATTRIBUTES), z.number());

const sheetSchema = z.object({
  uid: z.string(),
  speciesId: z.string(),
  speciesName: z.string(),
  nickname: z.string(),
  ability: z.string(),
  rank: z.enum(RANKS),
  natureId: z.string().nullable(),
  heldItem: heldItemSchema.nullable(),
  statuses: z.array(z.enum(STATUS_CONDITIONS)),
  damage: z.number(),
  lethalDamage: z.number(),
  willSpent: z.number(),
  attributePoints: attributePointsSchema,
  socialPoints: z.record(z.enum(SOCIAL_ATTRIBUTES), z.number()),
  skills: z.record(z.enum(POKEMON_SKILLS), z.number()),
  extraSkills: z.array(z.object({ name: z.string(), value: z.number() })),
  moves: z.array(
    z.object({
      moveId: z.string(),
      choice: z
        .object({
          accuracy: z.string().optional(),
          skill: z.string().optional(),
          damage: z.string().optional(),
        })
        .optional(),
    }),
  ),
  happiness: z.number(),
  loyalty: z.number(),
  trainingPoints: z.number(),
  accessories: z.array(z.string()),
  notes: z.string(),
  mysteryDungeon: z.object({
    bagSlots: z.array(z.string()),
    instinctAbility: z.string(),
    logicAbility: z.string(),
  }),
  combat: z.object({
    actionsUsed: z.number(),
    used: z.array(z.string()),
    battleBondUsed: z.boolean(),
  }),
  slot: slotSchema,
  // Optional, so saves from before Change Form kept a build per form still load.
  formBuilds: z
    .record(z.string(), z.object({ attributePoints: attributePointsSchema, ability: z.string() }))
    .optional(),
});

/** Checks a loaded save: the right version and shape, or it isn't read. */
export const saveSchema: z.ZodType<SaveData> = z.object({
  version: z.literal(SAVE_VERSION),
  options: z.object({ defense: z.enum(DEFENSE_OPTIONS), lethalDamage: z.boolean() }),
  pokemon: z.array(sheetSchema),
});

export function emptySave(): SaveData {
  return { version: SAVE_VERSION, options: { ...DEFAULT_OPTIONS }, pokemon: [] };
}
