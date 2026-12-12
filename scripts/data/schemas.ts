/**
 * Schemas for Pokerole-Data v3.0 records (see Pokerole-Data/DDL.md).
 * Objects are "loose": unknown extra fields pass through, so upstream additions
 * don't break the build; only missing or mistyped required fields fail.
 */
import { z } from 'zod';
import { RANKS } from '../../src/rules/ranks.ts';

const rank = z.enum(RANKS);

export const evolutionSchema = z.looseObject({
  To: z.string().optional(),
  From: z.string().optional(),
  Kind: z.string(),
  Speed: z.string().optional(),
  Item: z.string().optional(),
  Stat: z.string().optional(),
  Value: z.union([z.string(), z.number()]).optional(),
  Special: z.string().optional(),
});

export const learnSchema = z.looseObject({ Learned: rank, Name: z.string() });

export const pokemonSchema = z.looseObject({
  Number: z.number().int(),
  DexID: z.string(),
  Name: z.string(),
  Type1: z.string(),
  Type2: z.string(),
  BaseHP: z.number(),
  Strength: z.number(),
  MaxStrength: z.number(),
  Dexterity: z.number(),
  MaxDexterity: z.number(),
  Vitality: z.number(),
  MaxVitality: z.number(),
  Special: z.number(),
  MaxSpecial: z.number(),
  Insight: z.number(),
  MaxInsight: z.number(),
  Ability1: z.string(),
  Ability2: z.string(),
  HiddenAbility: z.string(),
  EventAbilities: z.string(),
  RecommendedRank: rank,
  GenderType: z.string(),
  Legendary: z.boolean(),
  GoodStarter: z.boolean(),
  _id: z.string().min(1),
  DexCategory: z.string(),
  Height: z.looseObject({ Meters: z.number(), Feet: z.number() }),
  Weight: z.looseObject({ Kilograms: z.number(), Pounds: z.number() }),
  DexDescription: z.string(),
  Evolutions: z.array(evolutionSchema),
  Image: z.string(),
  Moves: z.array(learnSchema),
});

export const moveSchema = z.looseObject({
  Name: z.string(),
  Type: z.string(),
  // Mostly a number; a few moves use text (e.g. variable power).
  Power: z.union([z.number(), z.string()]),
  Damage1: z.string(),
  Damage2: z.string(),
  Accuracy1: z.string(),
  Accuracy2: z.string(),
  Target: z.string(),
  Effect: z.string(),
  Description: z.string(),
  _id: z.string().min(1),
  Attributes: z.unknown().optional(),
  AddedEffects: z.unknown().optional(),
  Category: z.string(),
});

export const abilitySchema = z.looseObject({
  Name: z.string(),
  Effect: z.string(),
  Description: z.string(),
  _id: z.string().min(1),
});

export const itemSchema = z.looseObject({
  Name: z.string(),
  _id: z.string().min(1),
  Source: z.string(),
  PMD: z.boolean(),
  Pocket: z.string(),
  Category: z.string(),
  Description: z.string(),
  OneUse: z.boolean(),
  Image: z.string().optional(),
  /** HP units a healing item restores (potions). */
  HealthRestored: z.number().optional(),
});

export const natureSchema = z.looseObject({
  Name: z.string(),
  Nature: z.string(),
  Confidence: z.number(),
  Keywords: z.string(),
  Description: z.string(),
  _id: z.string().min(1),
});

export type RawEvolution = z.infer<typeof evolutionSchema>;
export type RawLearn = z.infer<typeof learnSchema>;
export type RawPokemon = z.infer<typeof pokemonSchema>;
export type RawMove = z.infer<typeof moveSchema>;
export type RawAbility = z.infer<typeof abilitySchema>;
export type RawItem = z.infer<typeof itemSchema>;
export type RawNature = z.infer<typeof natureSchema>;
