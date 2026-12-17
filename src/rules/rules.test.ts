import { describe, expect, it } from 'vitest';
import { POKEMON_TYPES } from '../theme/typeColors';
import {
  KEY_STONE_CHARGES,
  TRAINER_ATTRIBUTES,
  TRAINER_SKILLS,
  TRAINER_SKILL_GROUPS,
  ADJACENT_RANK_WEIGHT,
  BATTLE_BOND_LEVELS,
  BOX_COUNT,
  BOX_SLOTS,
  CRITICAL_BONUS_DICE,
  CRITICAL_MARGIN,
  EVOLUTION_COST_BY_SPEED,
  HIGH_CRITICAL_MARGIN,
  MAX_ACTIONS_PER_ROUND,
  OTHER_EVOLUTION_COST,
  PARTY_SIZE,
  TYPE_CHART,
  CHANCE_DIE_TRIGGER_FACE,
  AGE_TABLE,
  CHAMPION_ATTRIBUTE_LIMIT_BONUS,
  CRITICAL_FAILURE_MARGIN,
  DEFAULT_TRAINER_AGE,
  DEFAULT_TRAINER_RANK,
  DIE_SIDES,
  HIGH_RANK_BONUS,
  HUMAN_ATTRIBUTE_LIMIT,
  HUMAN_ATTRIBUTE_START,
  HUMAN_BASE_HP,
  CAUGHT_HAPPINESS,
  CAUGHT_LOYALTY,
  MOVES_KNOWN_BONUS,
  RANKS,
  RANK_TABLE,
  SOCIAL_ATTRIBUTE_LIMIT,
  SOCIAL_ATTRIBUTE_START,
  STANDARD_RANK_SPREAD,
  STARTER_HAPPINESS,
  STARTER_LOYALTY,
  STARTING_MONEY,
  SUCCESS_MIN_FACE,
  SUGGESTED_RANK_WEIGHT,
  WILL_BONUS,
  maxHp,
  maxMovesKnown,
  maxWill,
  rankIndex,
} from './index';

describe('ranks', () => {
  it('rank order', () =>
    expect(RANKS).toEqual([
      'Starter',
      'Rookie',
      'Standard',
      'Advanced',
      'Expert',
      'Ace',
      'Master',
      'Champion',
    ]));

  it('rankIndex follows rank order', () => {
    expect(rankIndex('Starter')).toBe(0);
    expect(rankIndex('Champion')).toBe(7);
  });

  it('rank table matches corebook p.30–31, 41', () => {
    expect(RANK_TABLE.Starter).toEqual({
      attributePoints: 0,
      socialPoints: 0,
      skillPoints: 5,
      skillLimit: 1,
      maxTargets: 1,
    });
    expect(RANK_TABLE.Rookie).toEqual({
      attributePoints: 2,
      socialPoints: 2,
      skillPoints: 10,
      skillLimit: 2,
      maxTargets: 2,
    });
    expect(RANK_TABLE.Standard).toEqual({
      attributePoints: 4,
      socialPoints: 4,
      skillPoints: 14,
      skillLimit: 3,
      maxTargets: 3,
    });
    expect(RANK_TABLE.Advanced).toEqual({
      attributePoints: 6,
      socialPoints: 6,
      skillPoints: 17,
      skillLimit: 4,
      maxTargets: 4,
    });
    expect(RANK_TABLE.Expert).toEqual({
      attributePoints: 8,
      socialPoints: 8,
      skillPoints: 19,
      skillLimit: 5,
      maxTargets: 5,
    });
    expect(RANK_TABLE.Ace).toEqual({
      attributePoints: 10,
      socialPoints: 10,
      skillPoints: 20,
      skillLimit: 5,
      maxTargets: 6,
    });
    expect(RANK_TABLE.Master).toEqual({
      attributePoints: 10,
      socialPoints: 10,
      skillPoints: 22,
      skillLimit: 5,
      maxTargets: 8,
    });
    expect(RANK_TABLE.Champion).toEqual({
      attributePoints: 14,
      socialPoints: 14,
      skillPoints: 25,
      skillLimit: 5,
      maxTargets: 10,
    });
  });

  it('master/champion bonuses (p.31)', () => {
    expect(HIGH_RANK_BONUS).toEqual({
      ranks: ['Master', 'Champion'],
      extraSkillDice: 2,
      derivedStatBonus: 3,
    });
    expect(CHAMPION_ATTRIBUTE_LIMIT_BONUS).toBe(2);
  });
});

it('age table (p.41)', () =>
  expect(AGE_TABLE).toEqual({
    Child: { attributePoints: 0, socialPoints: 0 },
    Teen: { attributePoints: 2, socialPoints: 2 },
    Adult: { attributePoints: 4, socialPoints: 4 },
    Senior: { attributePoints: 3, socialPoints: 6 },
  }));

it('character constants (p.22–28, 42, 44–45)', () => {
  expect([
    HUMAN_BASE_HP,
    HUMAN_ATTRIBUTE_START,
    HUMAN_ATTRIBUTE_LIMIT,
    SOCIAL_ATTRIBUTE_START,
    SOCIAL_ATTRIBUTE_LIMIT,
  ]).toEqual([4, 1, 5, 1, 5]);
  expect([
    WILL_BONUS,
    MOVES_KNOWN_BONUS,
    STARTING_MONEY,
    STARTER_HAPPINESS,
    STARTER_LOYALTY,
  ]).toEqual([3, 3, 2000, 2, 2]);
  expect([CAUGHT_HAPPINESS, CAUGHT_LOYALTY]).toEqual([2, 1]); // p.103
  expect([DEFAULT_TRAINER_RANK, DEFAULT_TRAINER_AGE]).toEqual(['Rookie', 'Teen']);
});

it('formulas', () => {
  expect(maxHp(4, 3)).toBe(7); // p.43 Chase
  expect(maxWill(1)).toBe(4); // p.43 Chase
  expect(maxMovesKnown(2)).toBe(5);
});

it('dice (p.35)', () =>
  expect([DIE_SIDES, SUCCESS_MIN_FACE, CRITICAL_FAILURE_MARGIN]).toEqual([6, 4, 3]));

it('Chance Dice trigger on a 6 (Colton, 2026-12-11)', () =>
  expect(CHANCE_DIE_TRIGGER_FACE).toBe(6));

it('generator weights (spec Phase 4)', () =>
  expect([STANDARD_RANK_SPREAD, SUGGESTED_RANK_WEIGHT, ADJACENT_RANK_WEIGHT]).toEqual([1, 60, 20]));

it("battle bond minimums are Colton's table", () =>
  expect(BATTLE_BOND_LEVELS.map((l) => [l.level, l.happiness, l.loyalty])).toEqual([
    [1, 3, 3],
    [2, 4, 3],
    [3, 4, 4],
    [4, 5, 4],
    [5, 5, 5],
  ]));

it('evolution costs', () => {
  expect(EVOLUTION_COST_BY_SPEED).toEqual({ Fast: 10, Medium: 30, Slow: 50 });
  expect(OTHER_EVOLUTION_COST).toBe(0);
});

it('combat values', () =>
  expect([
    MAX_ACTIONS_PER_ROUND,
    CRITICAL_MARGIN,
    HIGH_CRITICAL_MARGIN,
    CRITICAL_BONUS_DICE,
  ]).toEqual([5, 3, 2, 2]));

it('box size', () => expect([PARTY_SIZE, BOX_COUNT, BOX_SLOTS]).toEqual([6, 3, 30]));

describe('type chart spot checks', () => {
  it('known entries', () => {
    expect(TYPE_CHART.Electric.noEffect).toEqual(['Ground']);
    expect(TYPE_CHART.Fighting.superEffective).toEqual(
      expect.arrayContaining(['Normal', 'Ice', 'Rock', 'Dark', 'Steel']),
    );
    expect(TYPE_CHART.Dragon.noEffect).toEqual(['Fairy']);
    expect(TYPE_CHART.Fire.notVeryEffective).toEqual(
      expect.arrayContaining(['Fire', 'Water', 'Rock', 'Dragon']),
    );
  });

  it('every attacking type is a key and lists hold only known types', () => {
    expect(Object.keys(TYPE_CHART).sort()).toEqual([...POKEMON_TYPES].sort());
    for (const entry of Object.values(TYPE_CHART)) {
      for (const list of [entry.superEffective, entry.notVeryEffective, entry.noEffect]) {
        for (const t of list) expect(POKEMON_TYPES).toContain(t);
      }
    }
  });
});

describe('trainer values', () => {
  it('trainer skills are the 16 corebook skills in group order', () => {
    expect(TRAINER_SKILLS).toHaveLength(16);
    expect(TRAINER_SKILLS[0]).toBe('Brawl');
    expect(TRAINER_SKILLS.at(-1)).toBe('Science');
    expect(TRAINER_SKILL_GROUPS.Knowledge).toEqual(['Crafts', 'Lore', 'Medicine', 'Science']);
  });

  it('KEY_STONE_CHARGES is 10', () => {
    expect(KEY_STONE_CHARGES).toBe(10);
  });

  it('trainers have no Special attribute', () => {
    expect(TRAINER_ATTRIBUTES).toEqual(['Strength', 'Dexterity', 'Vitality', 'Insight']);
  });
});
