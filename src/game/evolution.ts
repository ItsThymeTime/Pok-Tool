import { normalizeName } from '../data/normalize';
import type { PokemonRecord } from '../data/records';
import type { EvolutionEdge, EvolutionFamily } from '../data/types';
import {
  CHANGE_FORM_GROUPS,
  EVOLUTION_COST_BY_SPEED,
  EVOLUTION_KINDS,
  EVOLUTION_STATS,
  EVOLUTION_STONES,
  OTHER_EVOLUTION_COST,
  POKEMON_ATTRIBUTES,
  STANDALONE_FORM_IDS,
  SWITCH_FORM_IDS,
} from '../rules';
import type { EvolutionSpeed, EvolutionStat } from '../rules';
import {
  attributeBase,
  attributeCap,
  speciesAbilities,
  type FormBuild,
  type PokemonSheet,
} from './pokemonSheet';
import type { TrainerSheet } from './trainerSheet';

export type EvolutionCost = { kind: 'fixed'; points: number } | { kind: 'pick-speed' };

/** A stat the Pokémon must reach to evolve. */
export interface StatNeed {
  stat: EvolutionStat;
  needs: number;
}

export interface EvolutionOption {
  targetId: string;
  edge: EvolutionEdge;
  cost: EvolutionCost;
  /** Enforced: the Pokémon's own stat must reach each. */
  stats: StatNeed[];
  /** Enforced: an EVOLUTION_STONES name the trainer must carry; it's used up. */
  stone: string | null;
  /** The requirements that are never enforced. */
  reminders: string[];
}

/** Where a stone sits in the trainer's pockets. */
export interface StoneSource {
  pocket: 'bigPocket' | 'smallPocket';
  index: number;
}

export interface EvolutionCheck {
  locked: boolean;
  /** "Needs …": what's missing, then the reminders. Null when there's nothing to say. */
  text: string | null;
  /** Where the needed stone was found; null when none is needed or it's missing. */
  stone: StoneSource | null;
}

const FORM_IDS: readonly string[] = [
  ...CHANGE_FORM_GROUPS.flat(),
  ...SWITCH_FORM_IDS,
  ...STANDALONE_FORM_IDS,
];

const isKnownSpeed = (speed: string | undefined): speed is EvolutionSpeed =>
  speed !== undefined && Object.hasOwn(EVOLUTION_COST_BY_SPEED, speed);

export function speedCost(speed: EvolutionSpeed): number {
  return EVOLUTION_COST_BY_SPEED[speed];
}

const isStone = (name: string | undefined): name is string =>
  name !== undefined && (EVOLUTION_STONES as readonly string[]).includes(name);

/** The stone the edge needs: named in `item`, or in `extra.Stone` (Tadbulb). */
function stoneOf(edge: EvolutionEdge): string | null {
  if (isStone(edge.item)) return edge.item;
  const extra = edge.extra?.Stone;
  return isStone(extra) ? extra : null;
}

function statsOf(edge: EvolutionEdge): StatNeed[] {
  if (!edge.stat || !Object.hasOwn(EVOLUTION_STATS, edge.stat)) return [];
  const needs = Number(edge.value);
  return edge.value && Number.isFinite(needs) ? [{ stat: edge.stat as EvolutionStat, needs }] : [];
}

/** The edge's requirements that are never enforced: everything but its stone and stat. */
export function reminderParts(edge: EvolutionEdge): string[] {
  const stone = stoneOf(edge);
  const parts: string[] = [];
  if (edge.item && edge.item !== stone) parts.push(edge.item);
  if (edge.stat && edge.value && statsOf(edge).length === 0) {
    parts.push(`${edge.stat} ${edge.value}`);
  }
  if (edge.special) parts.push(edge.special);
  if (edge.kind === 'Trade') parts.push('a trade');
  if (edge.extra) {
    for (const [key, value] of Object.entries(edge.extra)) {
      if (!(key === 'Stone' && value === stone)) parts.push(value);
    }
  }
  return parts;
}

const POCKETS = ['bigPocket', 'smallPocket'] as const;

/** Finds the stone in the big pocket, then the small one, by name (a dataset item or free text). */
export function findStone(
  trainer: TrainerSheet | undefined,
  stone: string,
  itemNames: ReadonlyMap<string, string>,
): StoneSource | null {
  if (!trainer) return null;
  const wanted = normalizeName(stone);
  for (const pocket of POCKETS) {
    const index = trainer[pocket].findIndex(({ item }) => {
      const name = item.kind === 'item' ? itemNames.get(item.itemId) : item.text;
      return name !== undefined && normalizeName(name) === wanted;
    });
    if (index >= 0) return { pocket, index };
  }
  return null;
}

/** What the Pokémon and trainer are missing for this evolution, and where its stone is. */
export function checkEvolution(
  option: EvolutionOption,
  sheet: PokemonSheet,
  trainer: TrainerSheet | undefined,
  itemNames: ReadonlyMap<string, string>,
): EvolutionCheck {
  const missing: string[] = [];
  for (const { stat, needs } of option.stats) {
    const has = sheet[EVOLUTION_STATS[stat]];
    if (has < needs) missing.push(`${stat} ${needs} (has ${has})`);
  }
  const stone = option.stone ? findStone(trainer, option.stone, itemNames) : null;
  if (option.stone && !stone) missing.push(`a ${option.stone} in the bag`);
  const parts = [...missing, ...option.reminders];
  return {
    locked: missing.length > 0,
    text: parts.length > 0 ? `Needs ${parts.join(', ')}` : null,
    stone,
  };
}

/** Takes one stone from its pocket entry; the entry goes when none are left. */
export function takeStone(trainer: TrainerSheet, from: StoneSource): TrainerSheet {
  const entries = trainer[from.pocket];
  const entry = entries[from.index];
  if (!entry) throw new Error('No stone there');
  const left = entry.quantity - 1;
  const next =
    left > 0
      ? entries.map((e, i) => (i === from.index ? { ...e, quantity: left } : e))
      : entries.filter((_, i) => i !== from.index);
  return { ...trainer, [from.pocket]: next };
}

function costOf(edge: EvolutionEdge): EvolutionCost {
  if (edge.kind !== 'Level') return { kind: 'fixed', points: OTHER_EVOLUTION_COST };
  return isKnownSpeed(edge.speed)
    ? { kind: 'fixed', points: speedCost(edge.speed) }
    : { kind: 'pick-speed' };
}

export function evolutionOptions(
  speciesId: string,
  family: EvolutionFamily | undefined,
): EvolutionOption[] {
  if (!family) return [];
  return family.edges
    .filter(
      (e) =>
        e.from === speciesId &&
        (EVOLUTION_KINDS as readonly string[]).includes(e.kind) &&
        !FORM_IDS.includes(e.to),
    )
    .map((edge) => ({
      targetId: edge.to,
      edge,
      cost: costOf(edge),
      stats: statsOf(edge),
      stone: stoneOf(edge),
      reminders: reminderParts(edge),
    }));
}

export function affordable(option: EvolutionOption, trainingPoints: number): boolean {
  const cheapest =
    option.cost.kind === 'fixed'
      ? option.cost.points
      : Math.min(...Object.values(EVOLUTION_COST_BY_SPEED));
  return cheapest <= trainingPoints;
}

export function formOptions(speciesId: string): string[] {
  const group = CHANGE_FORM_GROUPS.find((g) => g.includes(speciesId));
  return group ? group.filter((id) => id !== speciesId) : [];
}

export function changeSpecies(
  sheet: PokemonSheet,
  to: PokemonRecord,
  ability: string,
): PokemonSheet {
  const attributePoints = { ...sheet.attributePoints };
  for (const a of POKEMON_ATTRIBUTES) {
    const room = Math.max(0, attributeCap(to, a, sheet.rank) - attributeBase(to, a));
    attributePoints[a] = Math.min(attributePoints[a], room);
  }
  return { ...sheet, speciesId: to._id, speciesName: to.Name, ability, attributePoints };
}

/**
 * The ability a form change keeps without asking: the target form's remembered ability,
 * or on a first visit the current one, if the target has it. Null when one must be picked.
 */
export function formAbility(sheet: PokemonSheet, to: PokemonRecord): string | null {
  const candidate = sheet.formBuilds?.[to._id]?.ability ?? sheet.ability;
  return speciesAbilities(to).includes(candidate) ? candidate : null;
}

/**
 * Change Form. Each form keeps its own attribute points and ability; everything else is shared
 * (Colton, 2026-12-11). The current form's build is remembered. A form visited before gets its
 * build back exactly; a first visit carries the points over trimmed, like changeSpecies.
 * `picked` is the ability to use when formAbility gives null.
 */
export function changeForm(sheet: PokemonSheet, to: PokemonRecord, picked: string): PokemonSheet {
  const builds: Record<string, FormBuild> = {
    ...sheet.formBuilds,
    [sheet.speciesId]: { attributePoints: { ...sheet.attributePoints }, ability: sheet.ability },
  };
  const { [to._id]: remembered, ...others } = builds;
  const ability = formAbility(sheet, to) ?? picked;
  const changed = remembered
    ? {
        ...sheet,
        speciesId: to._id,
        speciesName: to.Name,
        ability,
        attributePoints: { ...remembered.attributePoints },
      }
    : changeSpecies(sheet, to, ability);
  return { ...changed, formBuilds: others };
}

export function evolve(
  sheet: PokemonSheet,
  to: PokemonRecord,
  ability: string,
  cost: number,
): PokemonSheet {
  if (cost > sheet.trainingPoints) throw new Error('Not enough Training Points');
  return { ...changeSpecies(sheet, to, ability), trainingPoints: sheet.trainingPoints - cost };
}
