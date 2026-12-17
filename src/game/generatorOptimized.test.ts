import { describe, expect, it } from 'vitest';
import type { MoveRecord } from '../data/records';
import { RANKS, maxMovesKnown, type Rank } from '../rules';
import { LEARNSET, MOVES, NATURES, move, species } from '../test/generatorFixtures';
import { legalProblems } from '../test/legal';
import { seededRng } from '../test/rng';
import { generatePokemon, GENERATED_SLOT, type GenerateInput } from './generatorBuild';
import {
  fitAttributes,
  fitSkills,
  fitSocial,
  leanOf,
  pickMovesOptimized,
} from './generatorOptimized';
import { createSheet, deriveSheet } from './pokemonSheet';

/** 1,600 builds: slow under a full parallel run. */
const SWEEP_TIMEOUT_MS = 60_000;

const special = (name: string, Type: string) =>
  move(name, { Type, Category: 'Special', Damage1: 'Special', Accuracy1: 'Special' });
const physical = (name: string, Type = 'Normal') => move(name, { Type });
const support = (name: string) =>
  move(name, { Category: 'Support', Power: 0, Damage1: '', Accuracy1: 'Insight' });

const byId = (pool: readonly MoveRecord[]) => new Map(pool.map((m) => [m._id, m]));

describe('lean', () => {
  it('lean follows the higher max', () => {
    const mon = species({ MaxSpecial: 5, MaxStrength: 3 });
    for (let seed = 0; seed < 20; seed++)
      expect(leanOf(mon, [physical('A'), physical('B')], seededRng(seed))).toBe('Special');
  });

  it('a tied max leans to the category with more moves', () => {
    const mon = species({ MaxSpecial: 4, MaxStrength: 4 });
    const pool = [
      physical('A'),
      special('B', 'Fire'),
      special('C', 'Fire'),
      move('D', { Category: 'Physical/Special' }),
    ];
    for (let seed = 0; seed < 20; seed++)
      expect(leanOf(mon, pool, seededRng(seed))).toBe('Special');
  });
});

describe('optimized moves', () => {
  const mon = species({ Type1: 'Grass', Type2: 'Ice', MaxSpecial: 5, MaxStrength: 3 });

  it('optimized moves are mostly damaging moves of the lean, STAB first', () => {
    const stab = [special('S1', 'Grass'), special('S2', 'Ice'), special('S3', 'Grass')];
    const other = [special('O1', 'Fire'), special('O2', 'Water'), special('O3', 'Electric')];
    const phys = [physical('P1'), physical('P2'), physical('P3')];
    const sup = [support('U1'), support('U2'), support('U3')];
    const pool = [...stab, ...other, ...phys, ...sup];
    for (let seed = 0; seed < 50; seed++) {
      const ids = pickMovesOptimized(mon, pool, 6, seededRng(seed));
      expect(ids).toHaveLength(6);
      for (const m of stab) expect(ids).toContain(m._id);
      expect(ids.filter((id) => other.some((m) => m._id === id))).toHaveLength(1);
      expect(ids.filter((id) => sup.some((m) => m._id === id))).toHaveLength(2);
      expect(ids.filter((id) => phys.some((m) => m._id === id))).toHaveLength(0);
    }
  });

  it('other damaging moves of the lean prefer a type it does not cover yet', () => {
    const pool = [
      special('S1', 'Grass'),
      special('F1', 'Fire'),
      special('F2', 'Fire'),
      special('W1', 'Water'),
    ];
    for (let seed = 0; seed < 50; seed++) {
      const ids = pickMovesOptimized(mon, pool, 3, seededRng(seed));
      // 3 slots: 1 support (none in the pool, so it goes back to damaging moves) and
      // 2 damaging: the STAB move, then one Fire and the Water move.
      expect(ids).toContain('s1');
      expect(ids).toContain('w1');
      expect(ids.filter((id) => id.startsWith('f'))).toHaveLength(1);
    }
  });

  it('when the lean runs out, the other category fills in before extra support', () => {
    const phys = [physical('P1'), physical('P2'), physical('P3')];
    const sup = [support('U1'), support('U2'), support('U3'), support('U4'), support('U5')];
    const pool = [special('S1', 'Ice'), ...phys, ...sup];
    for (let seed = 0; seed < 50; seed++) {
      const ids = pickMovesOptimized(mon, pool, 6, seededRng(seed));
      expect(ids).toContain('s1');
      for (const m of phys) expect(ids).toContain(m._id);
      expect(ids.filter((id) => id.startsWith('u'))).toHaveLength(2);
    }
  });

  it('extra slots after the support share take more support moves last', () => {
    const pool = [special('S1', 'Ice'), support('U1'), support('U2'), support('U3')];
    expect(pickMovesOptimized(mon, pool, 6, seededRng(1)).sort()).toEqual(['s1', 'u1', 'u2', 'u3']);
  });

  it('optimized with no damaging moves gives support only', () => {
    const pool = [support('U1'), support('U2'), support('U3')];
    for (let seed = 0; seed < 20; seed++)
      expect(pickMovesOptimized(mon, pool, 5, seededRng(seed)).sort()).toEqual(['u1', 'u2', 'u3']);
  });
});

describe('fitting points', () => {
  const sheetAt = (rank: Rank, mon = species()) => createSheet(mon, rank, 'u1', GENERATED_SLOT);

  it('attribute points follow the moves', () => {
    const mon = species();
    const moves = [
      move('A', { Category: 'Special', Accuracy1: 'Dexterity', Damage1: 'Special' }),
      move('B', { Category: 'Special', Accuracy1: 'Dexterity', Damage1: 'Special' }),
    ];
    for (let seed = 0; seed < 50; seed++) {
      const sheet = fitAttributes(sheetAt('Standard', mon), mon, moves, seededRng(seed));
      const p = sheet.attributePoints;
      expect(p.Special + p.Dexterity).toBe(4);
      expect([p.Strength, p.Vitality, p.Insight]).toEqual([0, 0, 0]);
    }
  });

  it('a choice counts toward the attribute it is higher in', () => {
    // Strength 2 beats Dexterity 1, so "Dexterity/Strength" counts toward Strength.
    const mon = species();
    const moves = [move('A', { Accuracy1: 'Dexterity/Strength', Damage1: '' })];
    const sheet = fitAttributes(sheetAt('Rookie', mon), mon, moves, seededRng(1));
    expect(sheet.attributePoints.Strength).toBe(2);
  });

  it('left-over attribute points go to Vitality, then Insight, then Dexterity', () => {
    const mon = species({ MaxStrength: 2 });
    const moves = [move('A', { Accuracy1: 'Strength', Damage1: 'Strength' })];
    const sheet = fitAttributes(sheetAt('Standard', mon), mon, moves, seededRng(1));
    // Strength is at its max; Vitality 2 → 5 takes 3, then Insight takes 1.
    expect(sheet.attributePoints).toMatchObject({ Strength: 0, Vitality: 3, Insight: 1 });
  });

  it('skill points follow the moves, then Evasion, Alert, Clash', () => {
    const moves = [move('A', { Accuracy2: 'Channel' }), move('B', { Accuracy2: 'Empathy' })];
    for (let seed = 0; seed < 20; seed++) {
      const sheet = fitSkills(sheetAt('Rookie'), moves, seededRng(seed));
      expect(sheet.skills).toMatchObject({ Channel: 2, Evasion: 2, Alert: 2, Clash: 2 });
      expect(Object.values(sheet.skills).reduce((a, b) => a + b, 0)).toBe(10);
    }
  });

  it('social points follow moves that roll a social attribute', () => {
    const moves = [move('Charm', { Category: 'Support', Accuracy1: 'Cute', Accuracy2: 'Perform' })];
    const sheet = fitSocial(sheetAt('Rookie'), moves, seededRng(1));
    expect(sheet.socialPoints.Cute).toBe(2);
  });

  it('social points go at random when no move rolls one', () => {
    const sheet = fitSocial(sheetAt('Standard'), [physical('A')], seededRng(1));
    expect(Object.values(sheet.socialPoints).reduce((a, b) => a + b, 0)).toBe(4);
  });
});

describe('optimized build', () => {
  const input = (rank: Rank, over: Partial<GenerateInput> = {}): GenerateInput => ({
    species: species({ Moves: LEARNSET }),
    rank,
    mode: 'optimized',
    moves: MOVES,
    natures: NATURES,
    uid: 'u1',
    ...over,
  });

  it('raised Insight adds more moves', () => {
    const moves = Array.from({ length: 15 }, (_, i) =>
      move(`Mind ${i}`, { Category: 'Special', Accuracy1: 'Insight', Damage1: 'Insight' }),
    );
    const mon = species({ Moves: moves.map((m) => ({ Name: m.Name, Learned: 'Starter' })) });
    const sheet = generatePokemon(input('Advanced', { species: mon, moves }), seededRng(3));
    const insight = deriveSheet(sheet, mon, 'vitality-both').attributes.Insight;
    expect(insight).toBeGreaterThan(mon.Insight);
    expect(sheet.moves).toHaveLength(maxMovesKnown(insight));
    expect(new Set(sheet.moves.map((m) => m.moveId)).size).toBe(sheet.moves.length);
  });

  it(
    'an optimized build is legal at every rank',
    () => {
      for (const rank of RANKS) {
        for (let seed = 0; seed < 200; seed++) {
          const i = input(rank);
          const sheet = generatePokemon(i, seededRng(seed));
          expect(legalProblems(sheet, i.species, MOVES), `${rank} seed ${seed}`).toEqual([]);
        }
      }
    },
    SWEEP_TIMEOUT_MS,
  );

  it('optimized moves come from the learnset at its rank', () => {
    const i = input('Rookie');
    const ids = generatePokemon(i, seededRng(1)).moves.map((m) => m.moveId);
    const known = byId(MOVES);
    expect(ids.every((id) => known.has(id))).toBe(true);
  });
});
