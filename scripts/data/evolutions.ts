import type { BuildWarning, EvolutionEdge, EvolutionFamily } from '../../src/data/types.ts';
import { EVOLUTION_FIXES, applyEvolutionFixes, type EvolutionFix } from './fixes.ts';
import { nameIndex } from './indexes.ts';
import type { Dataset } from './load.ts';
import { normalizeName } from '../../src/data/normalize.ts';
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

/** Edge fields as flat key/value pairs (extra fields prefixed), for comparing two sides. */
function flatFields(e: EvolutionEdge): Map<string, string> {
  const { extra, ...fields } = e;
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(fields)) if (v !== undefined) out.set(k, v);
  for (const [k, v] of Object.entries(extra ?? {})) out.set(`extra.${k}`, v);
  return out;
}

/**
 * Combine two descriptions of the same edge. The "To" side (the evolving Pokémon's own record)
 * wins. If the sides disagree on Kind, the To side is used whole so methods are never mixed.
 */
function merge(
  fromSide: EvolutionEdge | undefined,
  toSide: EvolutionEdge | undefined,
): { edge: EvolutionEdge; conflict: boolean } {
  if (!fromSide) return { edge: toSide!, conflict: false };
  if (!toSide) return { edge: fromSide, conflict: false };
  if (fromSide.kind !== toSide.kind) return { edge: toSide, conflict: true };
  const a = flatFields(fromSide);
  const b = flatFields(toSide);
  const conflict = [...a].some(([k, v]) => b.has(k) && b.get(k) !== v);
  const extra = { ...fromSide.extra, ...toSide.extra };
  const merged: EvolutionEdge = { ...fromSide, ...toSide };
  if (Object.keys(extra).length > 0) merged.extra = extra;
  return { edge: merged, conflict };
}

export function buildEvolutionFamilies(
  d: Dataset,
  fixes: readonly EvolutionFix[] = EVOLUTION_FIXES,
): {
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
      if (other === p._id) {
        warnings.push({ kind: 'self-evolution', from: p._id, ref: otherName });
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

  const names = new Map(d.pokemon.map((p) => [p._id, p.Name]));
  const merged = [...sides.values()].map((s) => {
    const { edge, conflict } = merge(s.viaFrom, s.viaTo);
    if (conflict) {
      warnings.push({ kind: 'conflicting-evolution', from: edge.from, ref: names.get(edge.to)! });
    }
    return edge;
  });
  const { edges, stale } = applyEvolutionFixes(merged, new Set(names.keys()), fixes);
  for (const fix of stale) warnings.push({ kind: 'stale-fix', from: fix.from, ref: fix.to });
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
