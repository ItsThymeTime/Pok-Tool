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
});
