import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { SWITCH_FORM_IDS } from './forms';
import { GENERATOR_EXCLUDED_IDS } from './generator';

const DATA_DIR = path.resolve(import.meta.dirname, '../../Pokerole-Data/v3.0');

/** Reads the real dataset from disk, slow under a full parallel run (as in build-data.test.ts). */
const DATASET_READ_TIMEOUT_MS = 30_000;

function datasetIds(): Set<string> {
  const dexDir = path.join(DATA_DIR, 'Pokedex');
  const ids = new Set<string>();
  for (const file of readdirSync(dexDir).filter((f) => f.endsWith('.json'))) {
    const record = JSON.parse(readFileSync(path.join(dexDir, file), 'utf-8')) as { _id: string };
    ids.add(record._id);
  }
  return ids;
}

it(
  'every excluded id is in the dataset',
  () => {
    const ids = datasetIds();
    expect(GENERATOR_EXCLUDED_IDS.filter((id) => !ids.has(id))).toEqual([]);
  },
  DATASET_READ_TIMEOUT_MS,
);

it('the excluded list includes every switch form', () => {
  expect(SWITCH_FORM_IDS.filter((id) => !GENERATOR_EXCLUDED_IDS.includes(id))).toEqual([]);
});
