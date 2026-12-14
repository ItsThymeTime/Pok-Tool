import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { EvolutionsFile, ItemRecord } from '../src/data/records.ts';
import type { PokemonSummary } from '../src/data/types.ts';
import { EVOLUTION_STONES } from '../src/rules/evolution.ts';
import { rollTags } from './data/moveTags.ts';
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

  it('strips Foundry fields from moves, keeping only the roll tags of Attributes', () => {
    const moves = readJson(out, 'moves.json') as { _id: string }[];
    const byId = (id: string) => moves.find((m) => m._id === id);
    expect(moves[0]).not.toHaveProperty('AddedEffects');
    // Lethal and SoundMove aren't roll tags.
    expect(byId('fire-blast')).toHaveProperty('Attributes', { AccuracyReduction: -2 });
    expect(byId('disarming-voice')).toHaveProperty('Attributes', { NeverMiss: true });
    expect(byId('tackle')).not.toHaveProperty('Attributes');
    expect(byId('fairy-wind')).not.toHaveProperty('Attributes');
  });

  it('keeps every roll tag and ignores malformed ones', () => {
    expect(
      rollTags({
        AccuracyReduction: 2,
        NeverMiss: true,
        AlwaysCrit: true,
        IgnoreDefenses: true,
        Lethal: true,
      }),
    ).toEqual({ AccuracyReduction: 2, NeverMiss: true, AlwaysCrit: true, IgnoreDefenses: true });
    expect(
      rollTags({ AccuracyReduction: '1', NeverMiss: 'yes', AlwaysCrit: false }),
    ).toBeUndefined();
    expect(rollTags(undefined)).toBeUndefined();
    expect(rollTags([])).toBeUndefined();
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
  expect(warnings.filter((w) => w.kind === 'stale-fix')).toEqual([]);
  const { families }: EvolutionsFile = readJson(out, 'evolutions.json');
  const edges = families.flatMap((f) => f.edges);
  expect(edges.find((e) => e.from === 'latios' && e.to === 'latios-mega-form')?.item).toBe(
    'Latiosite',
  );
  const burst = edges.filter((e) => e.to === 'necrozma-ultra-burst-form').map((e) => e.from);
  expect(burst.sort()).toEqual(['necrozma-dawn-wings-form', 'necrozma-dusk-mane-form']);
  // Stone evolutions lock on EVOLUTION_STONES by exact name: a renamed stone would quietly unlock them.
  const stones: readonly string[] = EVOLUTION_STONES;
  for (const e of edges.filter((x) => x.kind === 'Stone')) {
    expect(stones, `${e.from} → ${e.to}`).toContain(e.item ?? e.extra?.Stone);
  }
  const itemNames = (readJson(out, 'items.json') as ItemRecord[]).map((i) => i.Name);
  for (const stone of stones) expect(itemNames).toContain(stone);
  expect(edges.find((e) => e.from === 'kirlia' && e.to === 'gardevoir')).toEqual({
    from: 'kirlia',
    to: 'gardevoir',
    kind: 'Level',
    speed: 'Medium',
  });
}, 30_000);
