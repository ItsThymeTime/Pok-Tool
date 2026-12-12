import type { PokemonRecord } from '../data/records';
import {
  BOND_TRAIT_MAX,
  BOND_TRAIT_MIN,
  CHAMPION_ATTRIBUTE_LIMIT_BONUS,
  HIGH_RANK_BONUS,
  POKEMON_ATTRIBUTES,
  POKEMON_SKILLS,
  RANK_TABLE,
  SKILL_START,
  SOCIAL_ATTRIBUTES,
  SOCIAL_ATTRIBUTE_LIMIT,
  SOCIAL_ATTRIBUTE_START,
  STARTER_HAPPINESS,
  STARTER_LOYALTY,
  maxHp,
  maxMovesKnown,
  maxWill,
} from '../rules';
import type {
  DefenseOption,
  PokemonAttribute,
  PokemonSkill,
  Rank,
  SocialAttribute,
  StatusCondition,
} from '../rules';
import { battleBondLevel } from './bond';

export type Slot = { area: 'party'; index: number } | { area: 'box'; box: number; index: number };
export type HeldItem = { kind: 'item'; itemId: string } | { kind: 'text'; text: string };
export interface MoveChoice {
  accuracy?: string;
  skill?: string;
  damage?: string;
}
export interface KnownMove {
  moveId: string;
  choice?: MoveChoice;
}
export interface CombatState {
  actionsUsed: number;
  used: string[];
  battleBondUsed: boolean;
}

/** What Change Form keeps for each form: its attribute points and ability (Colton, 2026-12-11). */
export interface FormBuild {
  attributePoints: Record<PokemonAttribute, number>;
  ability: string;
}

export interface PokemonSheet {
  uid: string;
  speciesId: string;
  speciesName: string;
  nickname: string;
  ability: string;
  rank: Rank;
  natureId: string | null;
  heldItem: HeldItem | null;
  statuses: StatusCondition[];
  damage: number;
  lethalDamage: number;
  willSpent: number;
  attributePoints: Record<PokemonAttribute, number>;
  socialPoints: Record<SocialAttribute, number>;
  skills: Record<PokemonSkill, number>;
  extraSkills: { name: string; value: number }[];
  moves: KnownMove[];
  happiness: number;
  loyalty: number;
  trainingPoints: number;
  accessories: string[];
  notes: string;
  mysteryDungeon: { bagSlots: string[]; instinctAbility: string; logicAbility: string };
  combat: CombatState;
  slot: Slot;
  /**
   * The builds of the forms it isn't in now, by species `_id`, kept by Change Form.
   * Absent until the first form change (and in saves from before it existed).
   */
  formBuilds?: Record<string, FormBuild>;
}

export interface Budget {
  total: number;
  spent: number;
  left: number;
}

export interface SheetDerived {
  attributes: Record<PokemonAttribute, number>;
  attributeCaps: Record<PokemonAttribute, number>;
  social: Record<SocialAttribute, number>;
  maxHp: number;
  currentHp: number;
  maxWill: number;
  currentWill: number;
  initiative: number;
  defense: number;
  specialDefense: number;
  evasionPool: number;
  clashPhysicalPool: number;
  clashSpecialPool: number;
  skillLimit: number;
  extraSkillDice: number;
  maxMoves: number;
  battleBond: number;
  fainted: boolean;
  budgets: { attributes: Budget; social: Budget; skills: Budget };
}

export type ChangeResult =
  | { ok: true; sheet: PokemonSheet }
  | { ok: false; reason: 'no-points' | 'at-limit' | 'at-minimum' };

function record<K extends string, V>(keys: readonly K[], value: (key: K) => V): Record<K, V> {
  return Object.fromEntries(keys.map((k) => [k, value(k)])) as Record<K, V>;
}

/** Ability1, Ability2, Hidden, then the comma-separated event abilities; trimmed, blanks dropped. */
export function speciesAbilities(species: PokemonRecord): string[] {
  return [
    species.Ability1,
    species.Ability2,
    species.HiddenAbility,
    ...species.EventAbilities.split(','),
  ]
    .map((a) => a.trim())
    .filter((a) => a !== '');
}

export function createSheet(
  species: PokemonRecord,
  rank: Rank,
  uid: string,
  slot: Slot,
): PokemonSheet {
  return {
    uid,
    speciesId: species._id,
    speciesName: species.Name,
    nickname: '',
    ability: speciesAbilities(species)[0] ?? '',
    rank,
    natureId: null,
    heldItem: null,
    statuses: [],
    damage: 0,
    lethalDamage: 0,
    willSpent: 0,
    attributePoints: record(POKEMON_ATTRIBUTES, () => 0),
    socialPoints: record(SOCIAL_ATTRIBUTES, () => 0),
    skills: record(POKEMON_SKILLS, () => SKILL_START),
    extraSkills: [],
    moves: [],
    happiness: STARTER_HAPPINESS,
    loyalty: STARTER_LOYALTY,
    trainingPoints: 0,
    accessories: [],
    notes: '',
    mysteryDungeon: { bagSlots: [], instinctAbility: '', logicAbility: '' },
    combat: { actionsUsed: 0, used: [], battleBondUsed: false },
    slot,
  };
}

function isHighRank(rank: Rank): boolean {
  return HIGH_RANK_BONUS.ranks.includes(rank);
}

export function attributeBase(species: PokemonRecord, attr: PokemonAttribute): number {
  return species[attr];
}

export function attributeCap(species: PokemonRecord, attr: PokemonAttribute, rank: Rank): number {
  const max = species[`Max${attr}`];
  return rank === 'Champion' ? max + CHAMPION_ATTRIBUTE_LIMIT_BONUS : max;
}

function budget(total: number, spent: number): Budget {
  return { total, spent, left: total - spent };
}

function sum(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}

export function deriveSheet(
  sheet: PokemonSheet,
  species: PokemonRecord,
  defense: DefenseOption,
): SheetDerived {
  const rules = RANK_TABLE[sheet.rank];
  const high = isHighRank(sheet.rank);
  const bonus = high ? HIGH_RANK_BONUS.derivedStatBonus : 0;
  const attributes = record(
    POKEMON_ATTRIBUTES,
    (a) => attributeBase(species, a) + sheet.attributePoints[a],
  );
  const attributeCaps = record(POKEMON_ATTRIBUTES, (a) => attributeCap(species, a, sheet.rank));
  const social = record(SOCIAL_ATTRIBUTES, (a) =>
    Math.min(SOCIAL_ATTRIBUTE_START + sheet.socialPoints[a], SOCIAL_ATTRIBUTE_LIMIT),
  );
  const hpMax = maxHp(species.BaseHP, attributes.Vitality) + bonus;
  const willMax = maxWill(attributes.Insight) + bonus;
  const currentHp = Math.max(0, hpMax - sheet.damage);
  const skills = sheet.skills;
  return {
    attributes,
    attributeCaps,
    social,
    maxHp: hpMax,
    currentHp,
    maxWill: willMax,
    currentWill: Math.max(0, willMax - sheet.willSpent),
    initiative: attributes.Dexterity + skills.Alert + bonus,
    defense: attributes.Vitality + bonus,
    specialDefense:
      (defense === 'vitality-both' ? attributes.Vitality : attributes.Insight) + bonus,
    evasionPool: attributes.Dexterity + skills.Evasion,
    clashPhysicalPool: attributes.Strength + skills.Clash,
    clashSpecialPool: attributes.Special + skills.Clash,
    skillLimit: rules.skillLimit,
    extraSkillDice: high ? HIGH_RANK_BONUS.extraSkillDice : 0,
    maxMoves: maxMovesKnown(attributes.Insight),
    battleBond: battleBondLevel(sheet.happiness, sheet.loyalty),
    fainted: currentHp === 0,
    budgets: {
      attributes: budget(rules.attributePoints, sum(Object.values(sheet.attributePoints))),
      social: budget(rules.socialPoints, sum(Object.values(sheet.socialPoints))),
      skills: budget(
        rules.skillPoints,
        sum(Object.values(sheet.skills)) + sum(sheet.extraSkills.map((s) => s.value)),
      ),
    },
  };
}

const refuse = (reason: 'no-points' | 'at-limit' | 'at-minimum'): ChangeResult => ({
  ok: false,
  reason,
});

/** Shared +1/-1 logic: the budget is checked before the cap (Ruling A). */
function step(
  current: number,
  added: number,
  left: number,
  cap: number,
  delta: 1 | -1,
): 'no-points' | 'at-limit' | 'at-minimum' | null {
  if (delta > 0) {
    if (left <= 0) return 'no-points';
    if (current >= cap) return 'at-limit';
    return null;
  }
  return added <= 0 ? 'at-minimum' : null;
}

export function changeAttribute(
  sheet: PokemonSheet,
  species: PokemonRecord,
  attr: PokemonAttribute,
  delta: 1 | -1,
): ChangeResult {
  const budgets = deriveSheet(sheet, species, 'vitality-both').budgets.attributes;
  const points = sheet.attributePoints[attr];
  const reason = step(
    attributeBase(species, attr) + points,
    points,
    budgets.left,
    attributeCap(species, attr, sheet.rank),
    delta,
  );
  if (reason) return refuse(reason);
  return {
    ok: true,
    sheet: { ...sheet, attributePoints: { ...sheet.attributePoints, [attr]: points + delta } },
  };
}

export function changeSocial(
  sheet: PokemonSheet,
  attr: SocialAttribute,
  delta: 1 | -1,
): ChangeResult {
  const left = RANK_TABLE[sheet.rank].socialPoints - sum(Object.values(sheet.socialPoints));
  const points = sheet.socialPoints[attr];
  const reason = step(SOCIAL_ATTRIBUTE_START + points, points, left, SOCIAL_ATTRIBUTE_LIMIT, delta);
  if (reason) return refuse(reason);
  return {
    ok: true,
    sheet: { ...sheet, socialPoints: { ...sheet.socialPoints, [attr]: points + delta } },
  };
}

function skillsLeft(sheet: PokemonSheet): number {
  return (
    RANK_TABLE[sheet.rank].skillPoints -
    sum(Object.values(sheet.skills)) -
    sum(sheet.extraSkills.map((s) => s.value))
  );
}

export function changeSkill(sheet: PokemonSheet, skill: PokemonSkill, delta: 1 | -1): ChangeResult {
  const value = sheet.skills[skill];
  const reason = step(value, value, skillsLeft(sheet), RANK_TABLE[sheet.rank].skillLimit, delta);
  if (reason) return refuse(reason);
  return { ok: true, sheet: { ...sheet, skills: { ...sheet.skills, [skill]: value + delta } } };
}

export function changeExtraSkill(sheet: PokemonSheet, index: number, delta: 1 | -1): ChangeResult {
  const extra = sheet.extraSkills[index];
  if (!extra) return refuse('at-minimum');
  const reason = step(
    extra.value,
    extra.value,
    skillsLeft(sheet),
    RANK_TABLE[sheet.rank].skillLimit,
    delta,
  );
  if (reason) return refuse(reason);
  return {
    ok: true,
    sheet: {
      ...sheet,
      extraSkills: sheet.extraSkills.map((s, i) =>
        i === index ? { ...s, value: s.value + delta } : s,
      ),
    },
  };
}

type TrackField =
  | 'damage'
  | 'lethalDamage'
  | 'willSpent'
  | 'happiness'
  | 'loyalty'
  | 'trainingPoints';

function trackRange(field: TrackField, derived: SheetDerived): { min: number; max: number } {
  if (field === 'damage' || field === 'lethalDamage') return { min: 0, max: derived.maxHp };
  if (field === 'willSpent') return { min: 0, max: derived.maxWill };
  if (field === 'happiness' || field === 'loyalty') {
    return { min: BOND_TRAIT_MIN, max: BOND_TRAIT_MAX };
  }
  return { min: 0, max: Infinity };
}

export function clampTrack(
  sheet: PokemonSheet,
  field: TrackField,
  value: number,
  species: PokemonRecord,
  defense: DefenseOption,
): PokemonSheet {
  const { min, max } = trackRange(field, deriveSheet(sheet, species, defense));
  return { ...sheet, [field]: Math.min(max, Math.max(min, value)) };
}

/**
 * One step of a counter. A value left above its max (max HP dropped after evolving or
 * lowering Vitality) steps from the max, so the first step always shows.
 */
export function stepTrack(
  sheet: PokemonSheet,
  field: TrackField,
  delta: number,
  species: PokemonRecord,
  defense: DefenseOption,
): PokemonSheet {
  const { max } = trackRange(field, deriveSheet(sheet, species, defense));
  return clampTrack(sheet, field, Math.min(sheet[field], max) + delta, species, defense);
}
