import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import {
  CHANGE_FORM_GROUPS,
  MEGA_BY_MOVE,
  STANDALONE_FORM_IDS,
  SWITCH_FORMS,
  SWITCH_FORM_IDS,
} from './forms';

const DATA_DIR = path.resolve(import.meta.dirname, '../../Pokerole-Data/v3.0');

/** Reads the real dataset from disk, slow under a full parallel run (as in build-data.test.ts). */
const DATASET_READ_TIMEOUT_MS = 30_000;

/** Reading a folder is slow (1,200+ files), so each is read once. */
const cache = new Map<string, Set<string>>();

function datasetIds(folder = 'Pokedex'): Set<string> {
  const cached = cache.get(folder);
  if (cached) return cached;
  const DEX_DIR = path.join(DATA_DIR, folder);
  const ids = new Set<string>();
  cache.set(folder, ids);
  for (const file of readdirSync(DEX_DIR).filter((f) => f.endsWith('.json'))) {
    const record = JSON.parse(readFileSync(path.join(DEX_DIR, file), 'utf-8')) as { _id: string };
    ids.add(record._id);
  }
  return ids;
}

it(
  'every form id exists in the dataset',
  () => {
    const ids = datasetIds();
    const listed = [...CHANGE_FORM_GROUPS.flat(), ...SWITCH_FORM_IDS, ...STANDALONE_FORM_IDS];
    expect(listed.filter((id) => !ids.has(id))).toEqual([]);
  },
  DATASET_READ_TIMEOUT_MS,
);

it('no id is in two lists, or in two groups', () => {
  const listed = [...CHANGE_FORM_GROUPS.flat(), ...SWITCH_FORM_IDS, ...STANDALONE_FORM_IDS];
  const dupes = listed.filter((id, i) => listed.indexOf(id) !== i);
  expect(dupes).toEqual([]);
});

it(
  'every unlock item and Mega move exists in the dataset',
  () => {
    const items = datasetIds('Items');
    const moves = datasetIds('Moves');
    const unlockItems = Object.values(SWITCH_FORMS).flatMap((f) => f.unlockItemId ?? []);
    expect(unlockItems.filter((id) => !items.has(id))).toEqual([]);
    expect(Object.values(MEGA_BY_MOVE).filter((id) => !moves.has(id))).toEqual([]);
    expect(Object.keys(MEGA_BY_MOVE).filter((id) => !datasetIds().has(id))).toEqual([]);
  },
  DATASET_READ_TIMEOUT_MS,
);
