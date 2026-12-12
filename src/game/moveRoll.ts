/** Move pools and move rolls (corebook p.60–65). */
import type { MoveRecord } from '../data/records';
import {
  CRITICAL_BONUS_DICE,
  CRITICAL_MARGIN,
  HIGH_CRITICAL_MARGIN,
  HIGH_CRITICAL_TAG,
  MIN_DAMAGE,
  MIN_DAMAGE_POOL,
  STAB_DICE,
} from '../rules';
import { rollDice, scorePool, type PoolRoll } from './dice';
import type { MoveChoice, PokemonSheet, SheetDerived } from './pokemonSheet';

export interface PoolSource {
  options: string[];
  chosen: string | null;
  /** Null when the pool can't be worked out. */
  value: number | null;
}
/** The move tags that change a one-tap roll (from the move's `Attributes`). */
export interface RollTags {
  /** Low Accuracy N: successes removed from the accuracy roll before the hit is checked. */
  lowAccuracy: number;
  /** Not applied: the sheet only shows a reminder (Colton, 2026-12-11). */
  neverMiss: boolean;
  /** Every hit is a Critical Hit. */
  alwaysCrit: boolean;
  /** The foe's Def/Sp. Def doesn't lower the damage pool. */
  ignoreDefenses: boolean;
}
export interface MovePools {
  /** Attribute + skill (+ extra skill dice); null = hand roll. */
  accuracy: number | null;
  accuracySources: { attribute: PoolSource; skill: PoolSource | null };
  /** Before foe defense and crits, with STAB; null = no damage roll. */
  damage: number | null;
  damageSource: PoolSource | null;
  stab: boolean;
  highCritical: boolean;
  isSupport: boolean;
  tags: RollTags;
}
export interface MoveRoll {
  required: number;
  accuracy: PoolRoll;
  hit: boolean;
  critical: boolean;
  damage: PoolRoll | null;
  damageDealt: number | null;
  tags: RollTags;
}

const HAPPINESS = 'Happiness';
const LOYALTY = 'Loyalty';
const HAPPINESS_LOYALTY_POWER = 'Happiness + Loyalty';
const SUPPORT = 'Support';

/** Every name a move can draw dice from, with its value. */
export function sheetStats(sheet: PokemonSheet, derived: SheetDerived): Record<string, number> {
  return {
    ...derived.attributes,
    ...derived.social,
    ...sheet.skills,
    ...Object.fromEntries(sheet.extraSkills.map((s) => [s.name, s.value])),
    [HAPPINESS]: sheet.happiness,
    [LOYALTY]: sheet.loyalty,
  };
}

function has(stats: Record<string, number>, name: string): boolean {
  return Object.prototype.hasOwnProperty.call(stats, name);
}

/** Split a dataset field on `/`, pick the choice (or the highest known option). */
function pick(field: string, stats: Record<string, number>, choice?: string): PoolSource {
  const options = field
    .split('/')
    .map((o) => o.trim())
    .filter((o) => o !== '');
  const known = options.filter((o) => has(stats, o));
  if (known.length === 0 || known.length < options.length) {
    // Any unknown option makes the whole pool unknown, so Foul Play's "Target'sStrength/Special"
    // can't silently become Special.
    return { options, chosen: null, value: null };
  }
  const chosen =
    choice !== undefined && known.includes(choice)
      ? choice
      : known.reduce((best, o) => (stats[o] > stats[best] ? o : best));
  return { options, chosen, value: stats[chosen] };
}

function powerOf(power: MoveRecord['Power'], stats: Record<string, number>): number | null {
  if (typeof power === 'number') return power;
  if (power === HAPPINESS_LOYALTY_POWER) return stats[HAPPINESS] + stats[LOYALTY];
  return null;
}

export function rollTags(move: MoveRecord): RollTags {
  const a = move.Attributes ?? {};
  return {
    // Its size: a few records give it as a positive number (see MoveRollTags).
    lowAccuracy: Math.abs(a.AccuracyReduction ?? 0),
    neverMiss: a.NeverMiss === true,
    alwaysCrit: a.AlwaysCrit === true,
    ignoreDefenses: a.IgnoreDefenses === true,
  };
}

export function movePools(
  move: MoveRecord,
  stats: Record<string, number>,
  speciesTypes: string[],
  extraSkillDice: number,
  choice?: MoveChoice,
): MovePools {
  const attribute = pick(move.Accuracy1 ?? '', stats, choice?.accuracy);
  const skill =
    (move.Accuracy2 ?? '') === '' ? null : pick(move.Accuracy2 ?? '', stats, choice?.skill);
  const accuracy =
    attribute.value === null || (skill !== null && skill.value === null)
      ? null
      : attribute.value + (skill === null ? 0 : skill.value! + extraSkillDice);

  const isSupport = move.Category === SUPPORT;
  const damageField = move.Damage1 ?? '';
  const damageSource = damageField === '' ? null : pick(damageField, stats, choice?.damage);
  const power = powerOf(move.Power, stats);
  let damage: number | null = null;
  const modifierKnown = (move.Damage2 ?? '') === '' || move.Damage2 === HAPPINESS;
  if (!isSupport && damageSource?.value != null && power !== null && modifierKnown) {
    damage = damageSource.value + power + (move.Damage2 === HAPPINESS ? stats[HAPPINESS] : 0);
  }
  const stab = damage !== null && speciesTypes.includes(move.Type ?? '');
  if (stab && damage !== null) damage += STAB_DICE;

  return {
    accuracy,
    accuracySources: { attribute, skill },
    damage,
    damageSource,
    stab,
    highCritical: (move.Effect ?? '').includes(HIGH_CRITICAL_TAG),
    isSupport,
    tags: rollTags(move),
  };
}

export function rollMove(
  pools: MovePools,
  required: number,
  foeDefense: number,
  random: () => number = Math.random,
): MoveRoll {
  if (pools.accuracy === null) throw new Error("This move's accuracy can't be rolled here");
  const { tags } = pools;
  const accuracy = scorePool(rollDice(pools.accuracy, random), {
    required,
    removeSuccesses: tags.lowAccuracy,
  });
  const hit = accuracy.outcome === 'success';
  const margin = pools.highCritical ? HIGH_CRITICAL_MARGIN : CRITICAL_MARGIN;
  const critical = hit && (tags.alwaysCrit || accuracy.successes >= required + margin);
  if (!hit || pools.damage === null) {
    return { required, accuracy, hit, critical, damage: null, damageDealt: null, tags };
  }
  const dice = Math.max(
    MIN_DAMAGE_POOL,
    pools.damage + (critical ? CRITICAL_BONUS_DICE : 0) - (tags.ignoreDefenses ? 0 : foeDefense),
  );
  const damage = scorePool(rollDice(dice, random));
  return {
    required,
    accuracy,
    hit,
    critical,
    damage,
    damageDealt: Math.max(MIN_DAMAGE, damage.successes),
    tags,
  };
}
