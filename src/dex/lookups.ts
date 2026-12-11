/** Lookup maps over loaded data, built once per loaded array. */
import { normalizeName } from '../data/normalize';

const byNameCache = new WeakMap<object, Map<string, unknown>>();
const byIdCache = new WeakMap<object, Map<string, unknown>>();

/** Records by normalized name, matching names the way the data build does (`FIre Blast`, `Flabebe`). */
export function byName<T extends { Name: string }>(records: T[]): Map<string, T> {
  let map = byNameCache.get(records) as Map<string, T> | undefined;
  if (!map) {
    map = new Map(records.map((r) => [normalizeName(r.Name), r]));
    byNameCache.set(records, map);
  }
  return map;
}

/** Records by id (`_id` for dataset records, `id` for summaries). */
export function byId<T extends { _id: string } | { id: string }>(records: T[]): Map<string, T> {
  let map = byIdCache.get(records) as Map<string, T> | undefined;
  if (!map) {
    map = new Map(records.map((r) => ['_id' in r ? r._id : r.id, r]));
    byIdCache.set(records, map);
  }
  return map;
}

export const findByName = <T extends { Name: string }>(records: T[], name: string) =>
  byName(records).get(normalizeName(name));
