import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { PokemonSummary } from '../src/data/types.ts';
import { buildData } from './data/write.ts';
import { FIXTURES } from './data/testing.ts';

const tempDir = () => mkdtempSync(path.join(tmpdir(), 'poketool-out-'));
const readJson = (dir: string, file: string) =>
  JSON.parse(readFileSync(path.join(dir, file), 'utf8'));

const OUTPUTS = [
  'meta.json',
  'pokemon-index.json',
  'moves.json',
  'abilities.json',
  'items.json',
  'natures.json',
  'move-learners.json',
  'ability-holders.json',
  'evolutions.json',
];

describe('buildData (fixtures)', () => {
  const out = tempDir();
  const { warnings } = buildData({ datasetRoot: FIXTURES, outDir: out, datasetSha: 'abc' });

  it('writes all outputs', () => {
    for (const f of OUTPUTS) expect(existsSync(path.join(out, f)), f).toBe(true);
  });

  it('strips Foundry fields from moves', () => {
    const moves = readJson(out, 'moves.json');
    expect(moves[0]).not.toHaveProperty('AddedEffects');
    expect(moves[0]).not.toHaveProperty('Attributes');
  });

  it('writes one detail file per pokemon, with its family', () => {
    expect(readdirSync(path.join(out, 'pokemon'))).toHaveLength(11);
    expect(readJson(out, 'pokemon/charcadet.json')).toMatchObject({
      Name: 'Charcadet',
      familyId: 'charcadet',
    });
  });

  it('records sha, counts and warnings in meta', () => {
    const meta = readJson(out, 'meta.json');
    expect(meta.datasetSha).toBe('abc');
    expect(meta.counts.pokemon).toBe(11);
    expect(meta.warnings).toEqual(warnings);
    expect(Date.parse(meta.builtAt)).not.toBeNaN();
  });

  it('clears stale files from the output folder', () => {
    buildData({ datasetRoot: FIXTURES, outDir: out, datasetSha: 'abc' });
    expect(readdirSync(path.join(out, 'pokemon'))).toHaveLength(11);
  });
});

it('builds the real dataset', () => {
  // Integration: the dataset grows upstream, so lower bounds only.
  const out = tempDir();
  const { warnings } = buildData({
    datasetRoot: 'Pokerole-Data/v3.0',
    outDir: out,
    datasetSha: 'test',
  });
  const meta = readJson(out, 'meta.json');
  expect(meta.counts.pokemon).toBeGreaterThanOrEqual(1200);
  expect(meta.counts.moves).toBeGreaterThanOrEqual(892);
  expect(warnings.some((w) => w.ref === 'FIre Blast')).toBe(false);
  const index: PokemonSummary[] = readJson(out, 'pokemon-index.json');
  expect(index.filter((p) => p.isMega).length).toBeGreaterThanOrEqual(48);
  expect(readdirSync(path.join(out, 'pokemon'))).toHaveLength(index.length);
}, 30_000);
