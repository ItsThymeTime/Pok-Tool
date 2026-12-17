import { describe, expect, it } from 'vitest';
import { loadDataset, type Dataset } from './load.ts';
import {
  buildAbilityHolders,
  buildMoveLearners,
  buildSummaries,
  fileSlug,
  isMega,
} from './indexes.ts';
import { FIXTURES } from './testing.ts';

const data = loadDataset(FIXTURES);
const byName = (name: string) => data.pokemon.find((p) => p.Name === name)!;

function withIds(ids: string[]): Dataset {
  const base = byName('Charcadet');
  return { ...data, pokemon: ids.map((id) => ({ ...base, _id: id })) };
}

describe('isMega', () => {
  it('marks megas by evolution data, not name', () => {
    expect(isMega(byName('Abomasnow (Mega Form)'))).toBe(true);
    expect(isMega(byName('Abomasnow'))).toBe(false);
  });

  it('ignores "mega" inside a species name', () => {
    expect(isMega({ ...byName('Charcadet'), Name: 'Meganium' })).toBe(false);
  });
});

describe('buildSummaries', () => {
  const summaries = buildSummaries(data);

  it('keeps both Oinkologne forms despite shared DexID', () =>
    expect(summaries.filter((s) => s.dexId === '0916')).toHaveLength(2));

  it('summarizes a pokemon', () =>
    expect(summaries.find((s) => s.id === 'charcadet')).toEqual({
      id: 'charcadet',
      file: 'charcadet',
      dexId: '0935',
      number: 935,
      name: 'Charcadet',
      types: ['Fire'],
      suggestedRank: 'Starter',
      legendary: false,
      goodStarter: true,
      isMega: false,
      image: 'charcadet.png',
      firstMoveRank: 'Starter',
    }));

  it('firstMoveRank is the lowest rank of a move that resolves, or null', () => {
    const base = byName('Charcadet');
    const late = {
      ...base,
      _id: 'late',
      Moves: [
        { Name: 'Any Move', Learned: 'Starter' as const },
        { Name: 'Ember', Learned: 'Ace' as const },
        { Name: 'Leer', Learned: 'Expert' as const },
      ],
    };
    const none = { ...base, _id: 'none', Moves: [] };
    const out = buildSummaries({ ...data, pokemon: [late, none] });
    expect(out.find((s) => s.id === 'late')?.firstMoveRank).toBe('Expert');
    expect(out.find((s) => s.id === 'none')?.firstMoveRank).toBeNull();
  });

  it('sorts by dex number', () => {
    const numbers = summaries.map((s) => s.number);
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
  });

  it('throws on file slug collision', () =>
    expect(() => buildSummaries(withIds(['a-b', 'a.b']))).toThrow(/a-b/));
});

describe('fileSlug', () => {
  it('makes URL-safe slugs', () => {
    expect(fileSlug("farfetch'd")).toBe('farfetch-d');
    expect(fileSlug('zygarde-10%')).toMatch(/^[a-z0-9-]+$/);
  });
});

describe('buildMoveLearners', () => {
  const { learners, warnings } = buildMoveLearners(data);

  it('lists learners with rank', () =>
    expect(learners['ember']).toContainEqual({ pokemonId: 'charcadet', rank: 'Starter' }));

  it('resolves misspelled learnset names case-insensitively', () =>
    expect(learners['fire-blast']).toContainEqual({ pokemonId: 'charcadet', rank: 'Starter' }));

  it('warns, not throws, on unknown moves', () => {
    expect(warnings).toContainEqual({ kind: 'unknown-move', from: 'charcadet', ref: 'Any Move' });
    expect(warnings.some((w) => w.ref === 'FIre Blast')).toBe(false);
  });

  it('lists a Pokémon once per rank even if its learnset repeats a move', () => {
    const snover = byName('Snover');
    const repeated: Dataset = {
      ...data,
      pokemon: [
        {
          ...snover,
          Moves: [
            { Learned: 'Starter', Name: 'Tackle' },
            { Learned: 'Starter', Name: 'Tackle' },
            { Learned: 'Rookie', Name: 'Tackle' },
          ],
        },
      ],
    };
    expect(buildMoveLearners(repeated).learners['tackle']).toEqual([
      { pokemonId: 'snover', rank: 'Starter' },
      { pokemonId: 'snover', rank: 'Rookie' },
    ]);
  });
});

describe('buildAbilityHolders', () => {
  const { holders, warnings } = buildAbilityHolders(data);

  it('records ability slots', () => {
    expect(holders['flash-fire']).toContainEqual({ pokemonId: 'charcadet', slot: 'ability1' });
    expect(holders['flame-body']).toContainEqual({ pokemonId: 'charcadet', slot: 'ability2' });
  });

  it('skips empty ability fields', () => expect(warnings).toEqual([]));

  it('warns on unknown abilities', () => {
    const d = { ...data, pokemon: [{ ...byName('Charcadet'), HiddenAbility: 'Not Real' }] };
    expect(buildAbilityHolders(d).warnings).toContainEqual({
      kind: 'unknown-ability',
      from: 'charcadet',
      ref: 'Not Real',
    });
  });
});
