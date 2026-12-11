import type { BuildWarning, EvolutionEdge, EvolutionFamily } from '../../src/data/types.ts';
import { nameIndex } from './indexes.ts';
import type { Dataset } from './load.ts';
import { normalizeName } from './normalize.ts';
import type { RawEvolution } from './schemas.ts';

type DetailField = 'speed' | 'item' | 'stat' | 'value' | 'special';
const KNOWN_KEYS: Record<string, DetailField | 'kind'> = {
  Kind: 'kind',
  Speed: 'speed',
  Item: 'item',
  Stat: 'stat',
  Value: 'value',
  Special: 'special',
};
const LINK_KEYS = new Set(['To', 'From']);

/** Evolution details from one side of the link, as edge fields. */
function details(e: RawEvolution): Omit<EvolutionEdge, 'from' | 'to'> {
  const out: Omit<EvolutionEdge, 'from' | 'to'> = { kind: e.Kind };
  const extra: Record<string, string> = {};
  for (const [key, raw] of Object.entries(e)) {
    if (LINK_KEYS.has(key) || raw === undefined || raw === '') continue;
    const value = String(raw);
    const field = KNOWN_KEYS[key];
    if (field) out[field] = value;
    else extra[key] = value;
  }
  if (Object.keys(extra).length > 0) out.extra = extra;
  return out;
}

/** Merge two descriptions of the same edge; the "To" side (the evolving Pokémon's record) wins. */
function merge(
  fromSide: EvolutionEdge | undefined,
  toSide: EvolutionEdge | undefined,
): EvolutionEdge {
  if (!fromSide) return toSide!;
  if (!toSide) return fromSide;
  const extra = { ...fromSide.extra, ...toSide.extra };
  const merged: EvolutionEdge = { ...fromSide, ...toSide };
  if (Object.keys(extra).length > 0) merged.extra = extra;
  return merged;
}

export function buildEvolutionFamilies(d: Dataset): {
  families: EvolutionFamily[];
  familyOf: Record<string, string>;
  warnings: BuildWarning[];
} {
  const ids = nameIndex(d.pokemon);
  const warnings: BuildWarning[] = [];
  // Each edge keyed "from\u0000to", with the description from each side.
  const sides = new Map<string, { viaTo?: EvolutionEdge; viaFrom?: EvolutionEdge }>();

  for (const p of d.pokemon) {
    for (const e of p.Evolutions) {
      const otherName = e.To ?? e.From;
      if (otherName === undefined) continue;
      const other = ids.get(normalizeName(otherName));
      if (other === undefined) {
        warnings.push({ kind: 'unknown-evolution-target', from: p._id, ref: otherName });
        continue;
      }
      const [from, to] = e.To !== undefined ? [p._id, other] : [other, p._id];
      const key = `${from}\u0000${to}`;
      const entry = sides.get(key) ?? {};
      const edge = { from, to, ...details(e) };
      if (e.To !== undefined) entry.viaTo = edge;
      else entry.viaFrom = edge;
      sides.set(key, entry);
    }
  }

  const edges = [...sides.values()].map((s) => merge(s.viaFrom, s.viaTo));
  const neighbours = new Map<string, Set<string>>(d.pokemon.map((p) => [p._id, new Set()]));
  for (const e of edges) {
    neighbours.get(e.from)!.add(e.to);
    neighbours.get(e.to)!.add(e.from);
  }
  const hasIncoming = new Set(edges.map((e) => e.to));

  const families: EvolutionFamily[] = [];
  const familyOf: Record<string, string> = {};
  const visited = new Set<string>();
  for (const start of d.pokemon.map((p) => p._id).sort()) {
    if (visited.has(start)) continue;
    const members: string[] = [];
    const queue = [start];
    visited.add(start);
    while (queue.length > 0) {
      const id = queue.shift()!;
      members.push(id);
      for (const next of neighbours.get(id)!) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    members.sort();
    const memberSet = new Set(members);
    const roots = members.filter((m) => !hasIncoming.has(m));
    const id = roots[0] ?? members[0];
    for (const m of members) familyOf[m] = id;
    families.push({
      id,
      roots,
      members,
      edges: edges.filter((e) => memberSet.has(e.from)),
    });
  }
  return { families, familyOf, warnings };
}
