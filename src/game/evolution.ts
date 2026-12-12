import type { PokemonRecord } from '../data/records';
import type { EvolutionEdge, EvolutionFamily } from '../data/types';
import {
  CHANGE_FORM_GROUPS,
  EVOLUTION_COST_BY_SPEED,
  EVOLUTION_KINDS,
  OTHER_EVOLUTION_COST,
  POKEMON_ATTRIBUTES,
  STANDALONE_FORM_IDS,
  SWITCH_FORM_IDS,
} from '../rules';
import type { EvolutionSpeed } from '../rules';
import {
  attributeBase,
  attributeCap,
  speciesAbilities,
  type FormBuild,
  type PokemonSheet,
} from './pokemonSheet';

export type EvolutionCost = { kind: 'fixed'; points: number } | { kind: 'pick-speed' };

export interface EvolutionOption {
  targetId: string;
  edge: EvolutionEdge;
  cost: EvolutionCost;
  requirement: string | null;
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

export function requirementText(edge: EvolutionEdge): string | null {
  const parts: string[] = [];
  if (edge.item) parts.push(edge.item);
  if (edge.stat && edge.value) parts.push(`${edge.stat} ${edge.value}`);
  if (edge.special) parts.push(edge.special);
  if (edge.kind === 'Trade') parts.push('a trade');
  if (edge.extra) parts.push(...Object.values(edge.extra));
  return parts.length > 0 ? `Needs ${parts.join(', ')}` : null;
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
      requirement: requirementText(edge),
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
