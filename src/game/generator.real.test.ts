import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { MoveRecord, NatureRecord, PokemonRecord } from '../data/records';
import type { PokemonSummary } from '../data/types';
import { GENERATOR_EXCLUDED_IDS, RANKS } from '../rules';
import { useRealData } from '../test/fixtureData';
import { legalProblems } from '../test/legal';
import { seededRng } from '../test/rng';
import { pickTarget, rankOdds } from './generator';
import { generatePokemon, learnableMoves, type StatMode } from './generatorBuild';

/** Every species × every rank × both modes: about 20,000 builds. */
const SWEEP_TIMEOUT_MS = 180_000;
const RANDOM_PICKS = 2000;
const MODES: StatMode[] = ['random', 'optimized'];

describe('the generator on the real dataset', () => {
  const data = useRealData();
  const read = <T>(file: string) =>
    JSON.parse(readFileSync(path.join(data.outDir, file), 'utf8')) as T;

  it(
    'every species at every rank, in both modes, is rules-legal',
    () => {
      const index = read<PokemonSummary[]>('pokemon-index.json');
      const moves = read<MoveRecord[]>('moves.json');
      const natures = read<NatureRecord[]>('natures.json');
      const problems: string[] = [];
      let seed = 0;
      for (const summary of index) {
        const species = read<PokemonRecord>(`pokemon/${summary.file}.json`);
        for (const rank of RANKS) {
          for (const mode of MODES) {
            const input = { species, rank, mode, moves, natures, uid: 'u' };
            const sheet = generatePokemon(input, seededRng(seed++));
            for (const p of legalProblems(sheet, species, moves))
              problems.push(`${summary.id} ${rank} ${mode}: ${p}`);
          }
        }
      }
      expect(problems).toEqual([]);
    },
    SWEEP_TIMEOUT_MS,
  );

  it('fully random picks are never Megas or excluded forms', () => {
    const index = read<PokemonSummary[]>('pokemon-index.json');
    const rng = seededRng(7);
    const bad: string[] = [];
    for (let i = 0; i < RANDOM_PICKS; i++) {
      const target = pickTarget(index, { speciesId: null, rank: null }, rng);
      if (!target) bad.push('null');
      else if (target.summary.isMega || GENERATOR_EXCLUDED_IDS.includes(target.summary.id))
        bad.push(target.summary.id);
    }
    expect(bad).toEqual([]);
  });

  it('a randomly rolled rank always leaves it moves to learn', () => {
    // Colton, 2026-12-17: a Legendary that learns nothing below its suggested rank never rolls lower.
    const index = read<PokemonSummary[]>('pokemon-index.json');
    const moves = read<MoveRecord[]>('moves.json');
    const empty: string[] = [];
    for (const summary of index) {
      if (summary.firstMoveRank === null) continue;
      const species = read<PokemonRecord>(`pokemon/${summary.file}.json`);
      for (const rank of RANKS) {
        const rolled = rankOdds(summary.suggestedRank, summary.firstMoveRank)[rank] > 0;
        if (rolled && learnableMoves(species, rank, moves).length === 0)
          empty.push(`${summary.id} ${rank}`);
      }
    }
    expect(empty).toEqual([]);
  });

  it('every rank can be generated with the Pokémon left blank', () => {
    const index = read<PokemonSummary[]>('pokemon-index.json');
    for (const rank of RANKS)
      expect(pickTarget(index, { speciesId: null, rank }, seededRng(1)), rank).not.toBeNull();
  });
});
