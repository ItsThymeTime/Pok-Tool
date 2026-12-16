import { z } from 'zod';
import type { PokemonSheet } from '../game/pokemonSheet';
import type { TrainerSheet } from '../game/trainerSheet';
import {
  AGE_GROUPS,
  BATTLE_FORM_KINDS,
  DEFAULT_OPTIONS,
  DEFENSE_OPTIONS,
  POKEMON_ATTRIBUTES,
  POKEMON_SKILLS,
  POTION_IDS,
  RANKS,
  SOCIAL_ATTRIBUTES,
  STATUS_CONDITIONS,
  TRAINER_ATTRIBUTES,
  TRAINER_SKILLS,
  type DefenseOption,
  type PotionId,
} from '../rules';

/** The group's optional rules. */
export interface Options {
  defense: DefenseOption;
  lethalDamage: boolean;
}

/** When the save was last backed up, for the reminder. ISO dates. */
export interface BackupInfo {
  /** The last full export, or the date of the full save that was imported. */
  exportedAt?: string;
  /** The first change since then; absent when everything is backed up. */
  changedAt?: string;
  /** "Later" hides the reminder until this date. */
  snoozedUntil?: string;
}

/** Everything the app keeps between visits, stored as one document. */
export interface SaveData {
  version: 1;
  options: Options;
  pokemon: PokemonSheet[];
  /** The save's one trainer; absent until the player creates one. */
  trainer?: TrainerSheet;
  /** The player's box names, by box; a missing or blank one shows as 'Box N'. */
  boxNames?: string[];
  /** Absent until the first change. */
  backup?: BackupInfo;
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

const battleFormSchema = z.object({
  kind: z.enum(BATTLE_FORM_KINDS),
  base: z.object({
    speciesId: z.string(),
    speciesName: z.string(),
    attributePoints: attributePointsSchema,
    ability: z.string(),
  }),
  baseTrack: z
    .object({
      damage: z.number(),
      lethalDamage: z.number(),
      willSpent: z.number(),
      statuses: z.array(z.enum(STATUS_CONDITIONS)),
    })
    .nullable(),
  stayPending: z.boolean(),
});

export const sheetSchema = z.object({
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
  // Optional, so saves from before battle forms still load; absent when no form is on.
  battleForm: battleFormSchema.optional(),
});

const pocketSchema = z.array(z.object({ item: heldItemSchema, quantity: z.number() }));

/**
 * Potions are read tolerantly: POTION_IDS is a choice that may change, and a strict check
 * would make every save with a trainer unreadable (and never overwritten) after it did.
 * Unknown ids are dropped, missing ones count 0, and an open bottle of an unlisted potion is
 * dropped.
 */
const potionsSchema = z
  .record(z.string(), z.number())
  .transform(
    (saved) =>
      Object.fromEntries(POTION_IDS.map((id) => [id, saved[id] ?? 0])) as Record<PotionId, number>,
  );

const isPotionId = (id: string): id is PotionId => (POTION_IDS as readonly string[]).includes(id);

const openPotionSchema = z
  .object({ potionId: z.string(), unitsLeft: z.number() })
  .nullable()
  .transform((open) =>
    open && isPotionId(open.potionId)
      ? { potionId: open.potionId, unitsLeft: open.unitsLeft }
      : null,
  );

// Unknown keys are dropped, so trainers saved with the old League / Trainer's Licence
// and Concept fields (removed by Colton, 2026-12-12) still load.
export const trainerSchema = z.object({
  name: z.string(),
  playerName: z.string(),
  picture: z.string().nullable(),
  rank: z.enum(RANKS),
  age: z.enum(AGE_GROUPS),
  money: z.number(),
  damage: z.number(),
  lethalDamage: z.number(),
  willSpent: z.number(),
  attributePoints: z.record(z.enum(TRAINER_ATTRIBUTES), z.number()),
  socialPoints: z.record(z.enum(SOCIAL_ATTRIBUTES), z.number()),
  skills: z.record(z.enum(TRAINER_SKILLS), z.number()),
  extraSkills: z.array(z.object({ name: z.string(), value: z.number() })),
  natureId: z.string().nullable(),
  achievements: z.array(z.object({ text: z.string(), done: z.boolean() })),
  bigPocket: pocketSchema,
  smallPocket: pocketSchema,
  potions: potionsSchema,
  openPotion: openPotionSchema,
  badges: z.array(z.string()),
  // Defaults to none, so trainers saved before key items still load.
  keyItems: z.array(z.string()).default([]),
  keyStone: z.object({ owned: z.boolean(), charges: z.number() }),
  // Defaults to none, so trainers saved before the Battle Bond lead still load.
  battleBondLead: z.string().nullable().default(null),
});

/** Checks a loaded save: the right version and shape, or it isn't read. */
export const saveSchema: z.ZodType<SaveData> = z.object({
  version: z.literal(SAVE_VERSION),
  options: z.object({ defense: z.enum(DEFENSE_OPTIONS), lethalDamage: z.boolean() }),
  pokemon: z.array(sheetSchema),
  // Optional, so saves from before the trainer sheet still load (and stay without one).
  trainer: trainerSchema.optional(),
  // Optional, so saves from before box names still load.
  boxNames: z.array(z.string()).optional(),
  // Optional, so saves from before backups still load.
  backup: z
    .object({
      exportedAt: z.string().optional(),
      changedAt: z.string().optional(),
      snoozedUntil: z.string().optional(),
    })
    .optional(),
});

export function emptySave(): SaveData {
  return { version: SAVE_VERSION, options: { ...DEFAULT_OPTIONS }, pokemon: [] };
}
