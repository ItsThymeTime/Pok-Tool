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
