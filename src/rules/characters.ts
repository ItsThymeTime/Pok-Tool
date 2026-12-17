/** Trainer & Pokémon character constants and formulas. */
import type { AgeGroup } from './age';
import type { Rank } from './ranks';

/** Humans have a Base HP of 4 (p.26, p.42). */
export const HUMAN_BASE_HP = 4;
/** Humans start at 1 in each Attribute (p.22, p.41). */
export const HUMAN_ATTRIBUTE_START = 1;
/** Humans can raise each Attribute to 5 (p.22, p.41). */
export const HUMAN_ATTRIBUTE_LIMIT = 5;
/** Humans and Pokémon start at 1 in each Social Attribute (p.24). */
export const SOCIAL_ATTRIBUTE_START = 1;
/** Social Attributes can be raised to 5 (p.24). */
export const SOCIAL_ATTRIBUTE_LIMIT = 5;
/** Will Points = Insight + 3 (p.28, p.42, p.45). */
export const WILL_BONUS = 3;
/** A Pokémon can know at most Insight + 3 moves (p.44). */
export const MOVES_KNOWN_BONUS = 3;
/** A new trainer's starting money (p.42). */
export const STARTING_MONEY = 2000;
/** Happiness of a starter Pokémon (p.45). */
export const STARTER_HAPPINESS = 2;
/** Loyalty of a starter Pokémon (p.45). */
export const STARTER_LOYALTY = 2;
/** Happiness of a newly caught Pokémon (p.103). */
export const CAUGHT_HAPPINESS = 2;
/** Loyalty of a newly caught Pokémon (p.103). */
export const CAUGHT_LOYALTY = 1;
/** Standard adventures use Rookie trainers (p.41). */
export const DEFAULT_TRAINER_RANK: Rank = 'Rookie';
/** Standard adventures use Teen trainers (p.41). */
export const DEFAULT_TRAINER_AGE: AgeGroup = 'Teen';

/** Max HP = Base HP + Vitality (p.26). Pokémon Base HP comes from the Pokédex; humans use HUMAN_BASE_HP. */
export function maxHp(baseHp: number, vitality: number): number {
  return baseHp + vitality;
}

/** Max Will = Insight + WILL_BONUS (p.28). */
export function maxWill(insight: number): number {
  return insight + WILL_BONUS;
}

/** Max moves known = Insight + MOVES_KNOWN_BONUS (p.44). */
export function maxMovesKnown(insight: number): number {
  return insight + MOVES_KNOWN_BONUS;
}

/** The five Pokémon Attributes (p.22). */
export const POKEMON_ATTRIBUTES = [
  'Strength',
  'Dexterity',
  'Vitality',
  'Special',
  'Insight',
] as const;
export type PokemonAttribute = (typeof POKEMON_ATTRIBUTES)[number];

/** The five Social Attributes (p.24). */
export const SOCIAL_ATTRIBUTES = ['Tough', 'Cool', 'Beauty', 'Cute', 'Clever'] as const;
export type SocialAttribute = (typeof SOCIAL_ATTRIBUTES)[number];

/** Pokémon Skills by group (p.25). */
export const POKEMON_SKILL_GROUPS = {
  Fight: ['Brawl', 'Channel', 'Clash', 'Evasion'],
  Survival: ['Alert', 'Athletic', 'Nature', 'Stealth'],
  Social: ['Charm', 'Etiquette', 'Intimidate', 'Perform'],
} as const;

/** All twelve Pokémon Skills (p.25). */
export const POKEMON_SKILLS = [
  ...POKEMON_SKILL_GROUPS.Fight,
  ...POKEMON_SKILL_GROUPS.Survival,
  ...POKEMON_SKILL_GROUPS.Social,
] as const;
export type PokemonSkill = (typeof POKEMON_SKILLS)[number];

/** Skills start at 0 points (p.25). */
export const SKILL_START = 0;

/** The four trainer Attributes: humans have no Special (p.22, p.42). */
export const TRAINER_ATTRIBUTES = ['Strength', 'Dexterity', 'Vitality', 'Insight'] as const;
export type TrainerAttribute = (typeof TRAINER_ATTRIBUTES)[number];

/** Trainer Skills by group (p.42). */
export const TRAINER_SKILL_GROUPS = {
  Fight: ['Brawl', 'Throw', 'Weapons', 'Evasion'],
  Survival: ['Alert', 'Athletic', 'Nature', 'Stealth'],
  Social: ['Empathy', 'Etiquette', 'Intimidate', 'Perform'],
  Knowledge: ['Crafts', 'Lore', 'Medicine', 'Science'],
} as const;

/** All sixteen trainer Skills, in group order (p.42). */
export const TRAINER_SKILLS = [
  ...TRAINER_SKILL_GROUPS.Fight,
  ...TRAINER_SKILL_GROUPS.Survival,
  ...TRAINER_SKILL_GROUPS.Social,
  ...TRAINER_SKILL_GROUPS.Knowledge,
] as const;
export type TrainerSkill = (typeof TRAINER_SKILLS)[number];
