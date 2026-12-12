/**
 * Ranks — corebook p.30–31 (benefits) and p.41 ("Choosing a Rank" table).
 *
 * The numbers in RANK_TABLE are the TOTAL points a character has when created
 * at that rank (p.41), not extra points gained on ranking up.
 * Edit a value here and every part of the app that uses it follows.
 */

/** Rank order, lowest to highest (p.30–31). */
export const RANKS = [
  'Starter',
  'Rookie',
  'Standard',
  'Advanced',
  'Expert',
  'Ace',
  'Master',
  'Champion',
] as const;

export type Rank = (typeof RANKS)[number];

export interface RankRules {
  /** Points to distribute on Attributes (p.41). */
  attributePoints: number;
  /** Points to distribute on Social Attributes (p.41). */
  socialPoints: number;
  /** Skill points to distribute (p.41). */
  skillPoints: number;
  /** Max points in any one skill (p.41). */
  skillLimit: number;
  /** Max range of targets in battle (p.30–31). */
  maxTargets: number;
}

// prettier-ignore
export const RANK_TABLE: Record<Rank, RankRules> = {
  //          attributePoints  socialPoints  skillPoints  skillLimit  maxTargets
  Starter:  { attributePoints: 0,  socialPoints: 0,  skillPoints: 5,  skillLimit: 1, maxTargets: 1 },
  Rookie:   { attributePoints: 2,  socialPoints: 2,  skillPoints: 10, skillLimit: 2, maxTargets: 2 },
  Standard: { attributePoints: 4,  socialPoints: 4,  skillPoints: 14, skillLimit: 3, maxTargets: 3 },
  Advanced: { attributePoints: 6,  socialPoints: 6,  skillPoints: 17, skillLimit: 4, maxTargets: 4 },
  Expert:   { attributePoints: 8,  socialPoints: 8,  skillPoints: 19, skillLimit: 5, maxTargets: 5 },
  Ace:      { attributePoints: 10, socialPoints: 10, skillPoints: 20, skillLimit: 5, maxTargets: 6 },
  Master:   { attributePoints: 10, socialPoints: 10, skillPoints: 22, skillLimit: 5, maxTargets: 8 },
  Champion: { attributePoints: 14, socialPoints: 14, skillPoints: 25, skillLimit: 5, maxTargets: 10 },
};

/**
 * Master and Champion benefits (p.31): roll extra dice on all rolls involving
 * a Skill; HP, Will, base Initiative and Def/Sp.Def increase.
 */
export const HIGH_RANK_BONUS: { ranks: Rank[]; extraSkillDice: number; derivedStatBonus: number } =
  {
    ranks: ['Master', 'Champion'],
    extraSkillDice: 2,
    derivedStatBonus: 3,
  };

/** Champion: Attribute scores can go this many points beyond their limit (p.31). */
export const CHAMPION_ATTRIBUTE_LIMIT_BONUS = 2;

/** Position of a rank in RANKS (Starter = 0). */
export function rankIndex(rank: Rank): number {
  return RANKS.indexOf(rank);
}

/** Whether a rank gets the Master/Champion benefits in HIGH_RANK_BONUS (p.31). */
export function isHighRank(rank: Rank): boolean {
  return HIGH_RANK_BONUS.ranks.includes(rank);
}
