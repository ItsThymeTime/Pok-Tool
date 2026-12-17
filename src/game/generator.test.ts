import { describe, expect, it } from 'vitest';
import type { PokemonSummary } from '../data/types';
import { RANKS, type Rank } from '../rules';
import { seededRng } from '../test/rng';
import { pickTarget, randomPool, rankOdds } from './generator';

function summary(id: string, suggestedRank: Rank = 'Standard', isMega = false): PokemonSummary {
  return {
    id,
    file: id,
    dexId: '0000',
    number: 0,
    name: id,
    types: ['Normal'],
    suggestedRank,
    legendary: false,
    goodStarter: false,
    isMega,
    image: '',
  };
}

function only(odds: Partial<Record<Rank, number>>): Record<Rank, number> {
  return Object.fromEntries(RANKS.map((r) => [r, odds[r] ?? 0])) as Record<Rank, number>;
}

describe('rankOdds', () => {
  it('a Standard species is 20 / 60 / 20', () =>
    expect(rankOdds('Standard')).toEqual(only({ Rookie: 20, Standard: 60, Advanced: 20 })));

  it('Starter is 80 / 20 and Champion is 20 / 80', () => {
    expect(rankOdds('Starter')).toEqual(only({ Starter: 80, Rookie: 20 }));
    expect(rankOdds('Champion')).toEqual(only({ Master: 20, Champion: 80 }));
  });

  it('a Legendary uses the same rule', () =>
    expect(rankOdds('Ace')).toEqual(only({ Expert: 20, Ace: 60, Master: 20 })));
});

describe('species pick', () => {
  it('the random pool drops Megas and the excluded list', () => {
    const index = [
      summary('abomasnow-mega-form', 'Advanced', true),
      summary('egg'),
      summary('aegislash-blade-form'),
      summary('groudon-primal-form'),
      summary('aegislash'),
      summary('snover'),
    ];
    expect(randomPool(index).map((s) => s.id)).toEqual(['aegislash', 'snover']);
  });

  it('a chosen Pokémon can be a Mega or excluded', () => {
    const index = [
      summary('abomasnow-mega-form', 'Advanced', true),
      summary('egg'),
      summary('snover'),
    ];
    for (const id of ['abomasnow-mega-form', 'egg']) {
      const target = pickTarget(index, { speciesId: id, rank: null }, seededRng(1));
      expect(target?.summary.id).toBe(id);
    }
  });

  it('a chosen rank only picks species that can have it', () => {
    const index = [summary('big', 'Champion'), summary('small', 'Starter')];
    for (let seed = 0; seed < 50; seed++) {
      const target = pickTarget(index, { speciesId: null, rank: 'Rookie' }, seededRng(seed));
      expect(target).toEqual({ summary: index[1], rank: 'Rookie' });
    }
  });

  it('a chosen rank weights species by their own odds', () => {
    const index = [
      summary('rookie', 'Rookie'),
      summary('standard', 'Standard'),
      summary('starter', 'Starter'),
    ];
    const counts: Record<string, number> = { rookie: 0, standard: 0, starter: 0 };
    const picks = 3000;
    const rng = seededRng(42);
    for (let i = 0; i < picks; i++) {
      const target = pickTarget(index, { speciesId: null, rank: 'Rookie' }, rng);
      counts[target!.summary.id]++;
    }
    expect(Math.abs(counts.rookie / picks - 0.6)).toBeLessThan(0.03);
    expect(Math.abs(counts.standard / picks - 0.2)).toBeLessThan(0.03);
    expect(Math.abs(counts.starter / picks - 0.2)).toBeLessThan(0.03);
  });

  it('a chosen Pokémon and rank are kept as they are', () => {
    const index = [summary('small', 'Starter')];
    expect(pickTarget(index, { speciesId: 'small', rank: 'Master' }, seededRng(3))).toEqual({
      summary: index[0],
      rank: 'Master',
    });
  });

  it('a rank nobody can have gives null', () => {
    const index = [summary('small', 'Starter')];
    expect(pickTarget(index, { speciesId: null, rank: 'Champion' }, seededRng(3))).toBeNull();
  });

  it('with nothing chosen, the rank is rolled from the species odds', () => {
    const index = [summary('small', 'Starter')];
    for (let seed = 0; seed < 50; seed++) {
      const target = pickTarget(index, { speciesId: null, rank: null }, seededRng(seed));
      expect(['Starter', 'Rookie']).toContain(target?.rank);
    }
  });
});
