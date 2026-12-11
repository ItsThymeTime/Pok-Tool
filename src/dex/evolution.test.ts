import { describe, expect, it } from 'vitest';
import type { EvolutionEdge, EvolutionFamily } from '../data/types';
import { formatEvolution, layoutFamily } from './evolution';

const edge = (from: string, to: string, kind = 'Level', rest: Partial<EvolutionEdge> = {}) => ({
  from,
  to,
  kind,
  ...rest,
});

describe('formatEvolution', () => {
  it('shows level-up speed, Unknown when missing', () => {
    expect(formatEvolution(edge('snover', 'abomasnow', 'Level', { speed: 'Medium' }))).toEqual({
      method: 'Level up',
      speed: 'Medium',
      details: [],
    });
    expect(formatEvolution(edge('a', 'b')).speed).toBe('Unknown');
  });

  it('names the item, stat, special condition and extra details', () => {
    expect(formatEvolution(edge('a', 'b', 'Stone', { item: 'Dusk Stone' }))).toEqual({
      method: 'Stone',
      details: ['Dusk Stone'],
    });
    expect(
      formatEvolution(edge('a', 'b', 'Stat', { stat: 'Happiness', value: '4' })).details,
    ).toEqual(['Happiness 4']);
    expect(
      formatEvolution(edge('a', 'b', 'Special', { special: 'Learning Double Hit' })).details,
    ).toEqual(['Learning Double Hit']);
    expect(
      formatEvolution(edge('a', 'b', 'Level', { speed: 'Fast', extra: { Region: 'Alola' } }))
        .details,
    ).toEqual(['Region: Alola']);
  });

  it('labels megas, and passes unknown kinds through', () => {
    expect(formatEvolution(edge('a', 'b', 'Mega', { item: 'Abomasite' }))).toEqual({
      method: 'Mega Evolution',
      details: ['Abomasite'],
    });
    expect(formatEvolution(edge('a', 'b', 'Weird')).method).toBe('Weird');
  });
});

const family = (id: string, roots: string[], edges: EvolutionEdge[]): EvolutionFamily => ({
  id,
  roots,
  members: [...new Set(edges.flatMap((e) => [e.from, e.to]))].sort(),
  edges,
});

const ids = (stages: ReturnType<typeof layoutFamily>) => stages.map((s) => s.map((n) => n.id));

describe('layoutFamily', () => {
  it('branches', () => {
    const stages = layoutFamily(
      family(
        'charcadet',
        ['charcadet'],
        [edge('charcadet', 'armarouge', 'Special'), edge('charcadet', 'ceruledge', 'Special')],
      ),
    );
    expect(ids(stages)).toEqual([['charcadet'], ['armarouge', 'ceruledge']]);
    expect(stages[0][0].incoming).toEqual([]);
    expect(stages[1][0].incoming).toHaveLength(1);
  });

  it('chains through a mega', () => {
    expect(
      ids(
        layoutFamily(
          family(
            'snover',
            ['snover'],
            [edge('snover', 'abomasnow'), edge('abomasnow', 'abomasnow-mega-form', 'Mega')],
          ),
        ),
      ),
    ).toEqual([['snover'], ['abomasnow'], ['abomasnow-mega-form']]);
  });

  it('starts from the family id when there are no roots (Ogerpon)', () => {
    const masks = ['cornerstone', 'hearthflame', 'teal', 'wellspring'];
    const edges = masks.flatMap((a) => masks.filter((b) => b !== a).map((b) => edge(a, b, 'Form')));
    const stages = layoutFamily(family('cornerstone', [], edges));
    expect(ids(stages)).toEqual([['cornerstone'], ['hearthflame', 'teal', 'wellspring']]);
    expect(stages.flat()).toHaveLength(4);
    expect(stages[0][0].incoming).toHaveLength(3);
  });

  it('keeps cycle edges as incoming (Palafin)', () => {
    const stages = layoutFamily(
      family(
        'finizen',
        ['finizen'],
        [
          edge('finizen', 'palafin-zero'),
          edge('palafin-zero', 'palafin-hero', 'Special'),
          edge('palafin-hero', 'palafin-zero', 'Special'),
        ],
      ),
    );
    expect(ids(stages)).toEqual([['finizen'], ['palafin-zero'], ['palafin-hero']]);
    expect(stages[1][0].incoming).toHaveLength(2);
  });

  it('puts members it cannot reach in a last stage', () => {
    const f = family('a', ['a'], [edge('a', 'b')]);
    f.members.push('stray');
    expect(ids(layoutFamily(f))).toEqual([['a'], ['b'], ['stray']]);
  });
});
