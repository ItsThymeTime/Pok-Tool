import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { CHANGE_FORM_GROUPS, STANDALONE_FORM_IDS, SWITCH_FORM_IDS } from './forms';

const DEX_DIR = path.resolve(import.meta.dirname, '../../Pokerole-Data/v3.0/Pokedex');

function datasetIds(): Set<string> {
  const ids = new Set<string>();
  for (const file of readdirSync(DEX_DIR).filter((f) => f.endsWith('.json'))) {
    const record = JSON.parse(readFileSync(path.join(DEX_DIR, file), 'utf-8')) as { _id: string };
    ids.add(record._id);
  }
  return ids;
}

it('every form id exists in the dataset', () => {
  const ids = datasetIds();
  const listed = [...CHANGE_FORM_GROUPS.flat(), ...SWITCH_FORM_IDS, ...STANDALONE_FORM_IDS];
  expect(listed.filter((id) => !ids.has(id))).toEqual([]);
});

it('no id is in two lists, or in two groups', () => {
  const listed = [...CHANGE_FORM_GROUPS.flat(), ...SWITCH_FORM_IDS, ...STANDALONE_FORM_IDS];
  const dupes = listed.filter((id, i) => listed.indexOf(id) !== i);
  expect(dupes).toEqual([]);
});
