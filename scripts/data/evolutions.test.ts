import { describe, expect, it } from 'vitest';
import { buildEvolutionFamilies } from './evolutions.ts';
import { loadDataset, type Dataset } from './load.ts';
import { FIXTURES } from './testing.ts';

const data = loadDataset(FIXTURES);
const byName = (name: string) => data.pokemon.find((p) => p.Name === name)!;
const { families, familyOf, warnings } = buildEvolutionFamilies(data);
const fam = (id: string) => families.find((f) => f.id === familyOf[id])!;
const edge = (from: string, to: string) =>
  fam(from).edges.find((e) => e.from === from && e.to === to)!;

describe('buildEvolutionFamilies', () => {
  it('branches', () => {
    const f = fam('charcadet');
    expect([...f.members].sort()).toEqual(['armarouge', 'ceruledge', 'charcadet']);
    expect(f.roots).toEqual(['charcadet']);
    expect(f.id).toBe('charcadet');
  });

  it('dedupes edges listed on both sides', () =>
    expect(
      fam('snover').edges.filter((e) => e.from === 'snover' && e.to === 'abomasnow'),
    ).toHaveLength(1));

  it('keeps level speed', () => expect(edge('snover', 'abomasnow').speed).toBe('Medium'));

  it('keeps special conditions', () =>
    expect(edge('charcadet', 'armarouge').special).toBe('Wearing Auspicious Armor'));

  it('puts megas in the base family without looping', () => {
    expect(familyOf[byName('Abomasnow (Mega Form)')._id]).toBe(familyOf[byName('Snover')._id]);
    expect(edge('abomasnow', 'abomasnow-mega-form').item).toBe('Abomasite');
  });

  it('resolves accent-less names', () =>
    expect(familyOf[byName('Floette')._id]).toBe(familyOf[byName('Flabébé')._id]));

  it('gives a Pokémon with no evolutions its own family', () =>
    expect(fam("farfetch'd").members).toEqual(["farfetch'd"]));

  it('warns on and drops unknown evolution targets', () => {
    expect(warnings).toContainEqual({
      kind: 'unknown-evolution-target',
      from: 'floette',
      ref: 'Florges',
    });
    expect(fam('floette').edges.some((e) => e.to === 'Florges')).toBe(false);
  });

  it('assigns every pokemon to exactly one family', () => {
    const members = families.flatMap((f) => f.members);
    expect(members).toHaveLength(data.pokemon.length);
    expect(new Set(members).size).toBe(data.pokemon.length);
  });

  it('keeps extra evolution details', () => {
    const p = {
      ...byName('Snover'),
      Evolutions: [{ To: 'Abomasnow', Kind: 'Level', Region: 'Sinnoh' }],
    };
    const d: Dataset = { ...data, pokemon: [p, byName('Abomasnow')] };
    const { families: fs } = buildEvolutionFamilies(d);
    const e = fs[0].edges.find((x) => x.from === 'snover')!;
    expect(e.extra).toEqual({ Region: 'Sinnoh' });
  });

  it('handles a two-node cycle', () => {
    const a = { ...byName('Snover'), Evolutions: [{ To: 'Abomasnow', Kind: 'Level' }] };
    const b = { ...byName('Abomasnow'), Evolutions: [{ To: 'Snover', Kind: 'Level' }] };
    const cyc: Dataset = { ...data, pokemon: [a, b] };
    const result = buildEvolutionFamilies(cyc);
    expect(result.families).toHaveLength(1);
    expect(result.families[0].id).toBe('abomasnow');
  });

  it('takes the evolving side whole when the two sides disagree on Kind', () => {
    const a = {
      ...byName('Snover'),
      Evolutions: [{ To: 'Abomasnow', Kind: 'Special', Special: 'Learning Ice Punch' }],
    };
    const b = {
      ...byName('Abomasnow'),
      Evolutions: [{ From: 'Snover', Kind: 'Level', Speed: 'Medium' }],
    };
    const result = buildEvolutionFamilies({ ...data, pokemon: [a, b] });
    const e = result.families[0].edges.find((x) => x.from === 'snover' && x.to === 'abomasnow');
    expect(e).toEqual({
      from: 'snover',
      to: 'abomasnow',
      kind: 'Special',
      special: 'Learning Ice Punch',
    });
    expect(result.warnings).toContainEqual({
      kind: 'conflicting-evolution',
      from: 'snover',
      ref: 'Abomasnow',
    });
  });

  it('warns when the two sides give different values for the same field', () => {
    const a = {
      ...byName('Snover'),
      Evolutions: [{ To: 'Abomasnow', Kind: 'Level', Speed: 'Fast' }],
    };
    const b = {
      ...byName('Abomasnow'),
      Evolutions: [{ From: 'Snover', Kind: 'Level', Speed: 'Medium' }],
    };
    const result = buildEvolutionFamilies({ ...data, pokemon: [a, b] });
    expect(result.families[0].edges[0].speed).toBe('Fast');
    expect(result.warnings).toContainEqual({
      kind: 'conflicting-evolution',
      from: 'snover',
      ref: 'Abomasnow',
    });
  });

  it('does not warn when both sides agree', () =>
    expect(warnings.filter((w) => w.kind === 'conflicting-evolution')).toEqual([]));

  it('drops and warns on a Pokémon that evolves from itself', () => {
    const p = {
      ...byName('Abomasnow'),
      Evolutions: [{ From: 'Abomasnow', Kind: 'Level', Speed: 'Slow' }],
    };
    const result = buildEvolutionFamilies({ ...data, pokemon: [p] });
    expect(result.families[0].edges).toEqual([]);
    expect(result.families[0].roots).toEqual(['abomasnow']);
    expect(result.warnings).toContainEqual({
      kind: 'self-evolution',
      from: 'abomasnow',
      ref: 'Abomasnow',
    });
  });
});

describe('evolution fixes', () => {
  const megaEdge = { from: 'abomasnow', to: 'abomasnow-mega-form' };
  const fixed = (when: object) => ({
    ...megaEdge,
    when,
    replace: [{ ...megaEdge, kind: 'Mega', item: 'Fixed Stone' }],
    why: 'test',
  });
  const edgesOf = (result: ReturnType<typeof buildEvolutionFamilies>) =>
    result.families.flatMap((f) => f.edges);

  it('a fix replaces the edge it matches', () => {
    const result = buildEvolutionFamilies(data, [fixed({ item: 'Abomasite' })]);
    const e = edgesOf(result).find((x) => x.from === 'abomasnow' && x.to === 'abomasnow-mega-form');
    expect(e?.item).toBe('Fixed Stone');
    expect(result.warnings.filter((w) => w.kind === 'stale-fix')).toEqual([]);
  });

  it('a fix that no longer matches warns', () => {
    const result = buildEvolutionFamilies(data, [fixed({ item: 'Wrong' })]);
    const e = edgesOf(result).find((x) => x.from === 'abomasnow' && x.to === 'abomasnow-mega-form');
    expect(e?.item).toBe('Abomasite');
    expect(result.warnings).toContainEqual({
      kind: 'stale-fix',
      from: 'abomasnow',
      ref: 'abomasnow-mega-form',
    });
  });

  it('a fix for a Pokémon not in the dataset is skipped', () => {
    const result = buildEvolutionFamilies(data, [
      { ...fixed({}), from: 'latios', to: 'latios-mega-form' },
    ]);
    expect(result.warnings.filter((w) => w.kind === 'stale-fix')).toEqual([]);
  });

  it('a fix can move an edge to new sources', () => {
    const result = buildEvolutionFamilies(data, [
      {
        ...megaEdge,
        when: { kind: 'Mega' },
        replace: [{ from: 'snover', to: 'abomasnow-mega-form', kind: 'Mega' }],
        why: 'test',
      },
    ]);
    const edges = edgesOf(result);
    expect(edges.some((x) => x.from === 'snover' && x.to === 'abomasnow-mega-form')).toBe(true);
    expect(edges.some((x) => x.from === 'abomasnow' && x.to === 'abomasnow-mega-form')).toBe(false);
  });
});
