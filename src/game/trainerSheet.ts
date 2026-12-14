/** The trainer sheet (corebook p.42–43, field list §2): model, derived values and changes. */
import {
  AGE_TABLE,
  CHAMPION_ATTRIBUTE_LIMIT_BONUS,
  DEFAULT_TRAINER_AGE,
  DEFAULT_TRAINER_RANK,
  HIGH_RANK_BONUS,
  HUMAN_ATTRIBUTE_LIMIT,
  HUMAN_ATTRIBUTE_START,
  HUMAN_BASE_HP,
  KEY_STONE_CHARGES,
  POTION_IDS,
  RANK_TABLE,
  SKILL_START,
  SOCIAL_ATTRIBUTES,
  SOCIAL_ATTRIBUTE_LIMIT,
  SOCIAL_ATTRIBUTE_START,
  STARTING_MONEY,
  TRAINER_ATTRIBUTES,
  TRAINER_SKILLS,
  isHighRank,
  maxHp,
  maxWill,
  rankIndex,
} from '../rules';
import type {
  AgeGroup,
  PotionId,
  Rank,
  SocialAttribute,
  TrainerAttribute,
  TrainerSkill,
} from '../rules';
import { budget, record, refuse, stepRefusal, sum, type Budget, type ChangeResult } from './budget';
import type { HeldItem } from './pokemonSheet';

export type { ChangeResult } from './budget';

/** A dataset item, or free text. */
export type ItemRef = HeldItem;

export interface PocketEntry {
  item: ItemRef;
  quantity: number;
}

export interface TrainerSheet {
  name: string;
  playerName: string;
  /** A data URL, shrunk before saving; null when there's no picture. */
  picture: string | null;
  rank: Rank;
  age: AgeGroup;
  money: number;
  damage: number;
  lethalDamage: number;
  willSpent: number;
  attributePoints: Record<TrainerAttribute, number>;
  socialPoints: Record<SocialAttribute, number>;
  skills: Record<TrainerSkill, number>;
  extraSkills: { name: string; value: number }[];
  natureId: string | null;
  achievements: { text: string; done: boolean }[];
  bigPocket: PocketEntry[];
  smallPocket: PocketEntry[];
  potions: Record<PotionId, number>;
  openPotion: { potionId: PotionId; unitsLeft: number } | null;
  badges: string[];
  /** Important items that aren't carried in a pocket: a bike, a fishing rod… */
  keyItems: string[];
  keyStone: { owned: boolean; charges: number };
  /** The party Pokémon (uid) chosen to hold the top Battle Bond level in a tie (p.614). */
  battleBondLead: string | null;
}

export interface TrainerDerived {
  attributes: Record<TrainerAttribute, number>;
  attributeCap: number;
  social: Record<SocialAttribute, number>;
  maxHp: number;
  currentHp: number;
  maxWill: number;
  currentWill: number;
  skillLimit: number;
  extraSkillDice: number;
  budgets: { attributes: Budget; social: Budget; skills: Budget };
}

type Change = ChangeResult<TrainerSheet>;

export function createTrainer(): TrainerSheet {
  return {
    name: '',
    playerName: '',
    picture: null,
    rank: DEFAULT_TRAINER_RANK,
    age: DEFAULT_TRAINER_AGE,
    money: STARTING_MONEY,
    damage: 0,
    lethalDamage: 0,
    willSpent: 0,
    attributePoints: record(TRAINER_ATTRIBUTES, () => 0),
    socialPoints: record(SOCIAL_ATTRIBUTES, () => 0),
    skills: record(TRAINER_SKILLS, () => SKILL_START),
    extraSkills: [],
    natureId: null,
    achievements: [],
    bigPocket: [],
    smallPocket: [],
    potions: record(POTION_IDS, () => 0),
    openPotion: null,
    badges: [],
    keyItems: [],
    keyStone: { owned: false, charges: KEY_STONE_CHARGES },
    battleBondLead: null,
  };
}

function attributeCap(rank: Rank): number {
  return HUMAN_ATTRIBUTE_LIMIT + (rank === 'Champion' ? CHAMPION_ATTRIBUTE_LIMIT_BONUS : 0);
}

function attributesLeft(t: TrainerSheet): number {
  return (
    AGE_TABLE[t.age].attributePoints +
    RANK_TABLE[t.rank].attributePoints -
    sum(Object.values(t.attributePoints))
  );
}

function socialLeft(t: TrainerSheet): number {
  return (
    AGE_TABLE[t.age].socialPoints +
    RANK_TABLE[t.rank].socialPoints -
    sum(Object.values(t.socialPoints))
  );
}

function skillsSpent(t: TrainerSheet): number {
  return sum(Object.values(t.skills)) + sum(t.extraSkills.map((s) => s.value));
}

export function deriveTrainer(t: TrainerSheet): TrainerDerived {
  const rules = RANK_TABLE[t.rank];
  const high = isHighRank(t.rank);
  const bonus = high ? HIGH_RANK_BONUS.derivedStatBonus : 0;
  const attributes = record(
    TRAINER_ATTRIBUTES,
    (a) => HUMAN_ATTRIBUTE_START + t.attributePoints[a],
  );
  const social = record(SOCIAL_ATTRIBUTES, (a) =>
    Math.min(SOCIAL_ATTRIBUTE_START + t.socialPoints[a], SOCIAL_ATTRIBUTE_LIMIT),
  );
  const hpMax = maxHp(HUMAN_BASE_HP, attributes.Vitality) + bonus;
  const willMax = maxWill(attributes.Insight) + bonus;
  const age = AGE_TABLE[t.age];
  return {
    attributes,
    attributeCap: attributeCap(t.rank),
    social,
    maxHp: hpMax,
    currentHp: Math.max(0, hpMax - t.damage),
    maxWill: willMax,
    currentWill: Math.max(0, willMax - t.willSpent),
    skillLimit: rules.skillLimit,
    extraSkillDice: high ? HIGH_RANK_BONUS.extraSkillDice : 0,
    budgets: {
      attributes: budget(
        age.attributePoints + rules.attributePoints,
        sum(Object.values(t.attributePoints)),
      ),
      social: budget(age.socialPoints + rules.socialPoints, sum(Object.values(t.socialPoints))),
      skills: budget(rules.skillPoints, skillsSpent(t)),
    },
  };
}

export function changeTrainerAttribute(
  t: TrainerSheet,
  attr: TrainerAttribute,
  delta: 1 | -1,
): Change {
  const points = t.attributePoints[attr];
  const reason = stepRefusal(
    HUMAN_ATTRIBUTE_START + points,
    points,
    attributesLeft(t),
    attributeCap(t.rank),
    delta,
  );
  if (reason) return refuse(reason);
  return {
    ok: true,
    sheet: { ...t, attributePoints: { ...t.attributePoints, [attr]: points + delta } },
  };
}

export function changeTrainerSocial(t: TrainerSheet, attr: SocialAttribute, delta: 1 | -1): Change {
  const points = t.socialPoints[attr];
  const reason = stepRefusal(
    SOCIAL_ATTRIBUTE_START + points,
    points,
    socialLeft(t),
    SOCIAL_ATTRIBUTE_LIMIT,
    delta,
  );
  if (reason) return refuse(reason);
  return { ok: true, sheet: { ...t, socialPoints: { ...t.socialPoints, [attr]: points + delta } } };
}

function skillsLeft(t: TrainerSheet): number {
  return RANK_TABLE[t.rank].skillPoints - skillsSpent(t);
}

export function changeTrainerSkill(t: TrainerSheet, skill: TrainerSkill, delta: 1 | -1): Change {
  const value = t.skills[skill];
  const reason = stepRefusal(value, value, skillsLeft(t), RANK_TABLE[t.rank].skillLimit, delta);
  if (reason) return refuse(reason);
  return { ok: true, sheet: { ...t, skills: { ...t.skills, [skill]: value + delta } } };
}

export function changeTrainerExtraSkill(t: TrainerSheet, index: number, delta: 1 | -1): Change {
  const extra = t.extraSkills[index];
  if (!extra) return refuse('at-minimum');
  const reason = stepRefusal(
    extra.value,
    extra.value,
    skillsLeft(t),
    RANK_TABLE[t.rank].skillLimit,
    delta,
  );
  if (reason) return refuse(reason);
  return {
    ok: true,
    sheet: {
      ...t,
      extraSkills: t.extraSkills.map((s, i) =>
        i === index ? { ...s, value: s.value + delta } : s,
      ),
    },
  };
}

/**
 * One step of HP or Will taken, kept between 0 and the max. A value left above its max
 * (max dropped after lowering Vitality or Insight) steps from the max, so the first step shows.
 */
export function stepTrainerTrack(
  t: TrainerSheet,
  field: 'damage' | 'lethalDamage' | 'willSpent',
  delta: number,
): TrainerSheet {
  const d = deriveTrainer(t);
  const max = field === 'willSpent' ? d.maxWill : d.maxHp;
  const next = Math.min(t[field], max) + delta;
  return { ...t, [field]: Math.min(max, Math.max(0, next)) };
}

/** Money is a whole number, never below 0. */
export function setMoney(t: TrainerSheet, money: number): TrainerSheet {
  return { ...t, money: Math.max(0, Math.trunc(money)) };
}

export function stepPocketQuantity(
  t: TrainerSheet,
  pocket: 'bigPocket' | 'smallPocket',
  index: number,
  delta: 1 | -1,
): Change {
  const entry = t[pocket][index];
  if (!entry || (delta < 0 && entry.quantity <= 1)) return refuse('at-minimum');
  return {
    ok: true,
    sheet: {
      ...t,
      [pocket]: t[pocket].map((e, i) => (i === index ? { ...e, quantity: e.quantity + delta } : e)),
    },
  };
}

export function stepPotionCount(t: TrainerSheet, id: PotionId, delta: 1 | -1): Change {
  const count = t.potions[id];
  if (delta < 0 && count <= 0) return refuse('at-minimum');
  return { ok: true, sheet: { ...t, potions: { ...t.potions, [id]: count + delta } } };
}

/** Takes one bottle from its count and makes it the open potion, full; replaces any open one. */
export function openPotion(t: TrainerSheet, id: PotionId, units: number): Change {
  if (t.potions[id] <= 0) return refuse('at-minimum');
  return {
    ok: true,
    sheet: {
      ...t,
      potions: { ...t.potions, [id]: t.potions[id] - 1 },
      openPotion: { potionId: id, unitsLeft: units },
    },
  };
}

/** Units left in the open potion, between 0 and its units. */
export function stepOpenPotion(t: TrainerSheet, delta: 1 | -1, units: number): Change {
  const open = t.openPotion;
  if (!open) return refuse('at-minimum');
  const reason = stepRefusal(open.unitsLeft, open.unitsLeft, Infinity, units, delta);
  if (reason) return refuse(reason);
  return { ok: true, sheet: { ...t, openPotion: { ...open, unitsLeft: open.unitsLeft + delta } } };
}

export function stepKeyStone(t: TrainerSheet, delta: 1 | -1): Change {
  const { charges } = t.keyStone;
  const reason = stepRefusal(charges, charges, Infinity, KEY_STONE_CHARGES, delta);
  if (reason) return refuse(reason);
  return { ok: true, sheet: { ...t, keyStone: { ...t.keyStone, charges: charges + delta } } };
}

export function rechargeKeyStone(t: TrainerSheet): TrainerSheet {
  return { ...t, keyStone: { ...t.keyStone, charges: KEY_STONE_CHARGES } };
}

/** Whether a Pokémon's rank is above its trainer's; false with no trainer (field list §1). */
export function rankedPastTrainer(rank: Rank, trainer: TrainerSheet | undefined): boolean {
  return trainer !== undefined && rankIndex(rank) > rankIndex(trainer.rank);
}
