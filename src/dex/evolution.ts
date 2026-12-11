/** Evolution families for display: method labels and left-to-right stages. */
import type { EvolutionEdge, EvolutionFamily } from '../data/types';

export interface EvolutionMethod {
  method: string;
  /** Level-up speed (README: "include evolution speed"); only for Level evolutions. */
  speed?: string;
  details: string[];
}

const METHOD_NAMES: Record<string, string> = {
  Level: 'Level up',
  Stone: 'Stone',
  Item: 'Item',
  Trade: 'Trade',
  Mega: 'Mega Evolution',
  Form: 'Form change',
  Stat: 'Stat',
  Special: 'Special',
};

export function formatEvolution(edge: EvolutionEdge): EvolutionMethod {
  const details: string[] = [];
  if (edge.item) details.push(edge.item);
  if (edge.stat) details.push(edge.value ? `${edge.stat} ${edge.value}` : edge.stat);
  if (edge.special) details.push(edge.special);
  for (const [key, value] of Object.entries(edge.extra ?? {})) details.push(`${key}: ${value}`);
  const result: EvolutionMethod = { method: METHOD_NAMES[edge.kind] ?? edge.kind, details };
  if (edge.kind === 'Level') result.speed = edge.speed || 'Unknown';
  return result;
}

export interface EvolutionNode {
  id: string;
  /** Every step into this member, including ones that close a cycle. */
  incoming: EvolutionEdge[];
}

/**
 * Stages of a family, breadth-first from its roots (or from the family id when
 * the family is a cycle with no root). Each member appears once, in the stage
 * where it is first reached; members never reached form a last stage.
 */
export function layoutFamily(family: EvolutionFamily): EvolutionNode[][] {
  const node = (id: string): EvolutionNode => ({
    id,
    incoming: family.edges.filter((e) => e.to === id),
  });
  const placed = new Set<string>();
  const stages: EvolutionNode[][] = [];
  let current = family.roots.length > 0 ? [...family.roots] : [family.id];
  current.forEach((id) => placed.add(id));
  while (current.length > 0) {
    stages.push(current.map(node));
    const next: string[] = [];
    for (const from of current) {
      for (const e of family.edges) {
        if (e.from === from && !placed.has(e.to)) {
          placed.add(e.to);
          next.push(e.to);
        }
      }
    }
    current = next;
  }
  const unreached = family.members.filter((id) => !placed.has(id));
  if (unreached.length > 0) stages.push(unreached.map(node));
  return stages;
}
