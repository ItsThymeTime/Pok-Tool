import { describe, expect, it } from 'vitest';
import type { PokemonSummary } from '../data/types';
import { filterPokemon, rankByName, searchKey, searchPokemon } from './search';

function mon(name: string, number: number, extra: Partial<PokemonSummary> = {}): PokemonSummary {
  const dexId = String(number).padStart(4, '0');
  return {
    id: name.toLowerCase(),
    file: name.toLowerCase(),
    dexId,
    number,
    name,
    types: ['Normal'],
    suggestedRank: 'Starter',
    legendary: false,
    goodStarter: false,
    isMega: false,
    image: '',
    firstMoveRank: 'Starter',
    ...extra,
  };
}

const INDEX = [
  mon('Charmander', 4, { types: ['Fire'], goodStarter: true }),
  mon('Charizard', 6, { types: ['Fire', 'Flying'], suggestedRank: 'Expert' }),
  mon('Charizard (Mega X Form)', 6, { dexId: '0006M2', types: ['Fire', 'Dragon'] }),
  mon('Pikachu', 25, { types: ['Electric'], suggestedRank: 'Rookie' }),
  mon('Vulpix (Alolan Form)', 37, { dexId: '0037A', types: ['Ice'] }),
  mon("Farfetch'd", 83),
  mon('Mr. Mime', 122, { types: ['Psychic', 'Fairy'] }),
  mon('Porygon-Z', 474),
  mon('Flabébé', 669, { types: ['Fairy'] }),
  mon('Zygarde 10%', 718, { types: ['Dragon', 'Ground'], legendary: true }),
];

const names = (list: PokemonSummary[]) => list.map((p) => p.name);
const find = (q: string) => names(searchPokemon(INDEX, q));

describe('searchKey', () => {
  it('drops accents and punctuation, and treats hyphens as spaces', () => {
    expect(searchKey("Farfetch'd")).toBe('farfetchd');
    expect(searchKey('Porygon-Z')).toBe('porygon z');
    expect(searchKey('Flabébé')).toBe('flabebe');
    expect(searchKey('Mr. Mime')).toBe('mr mime');
  });
});

describe('searchPokemon', () => {
  it('finds name prefixes in index order', () => {
    expect(find('char')).toEqual(['Charmander', 'Charizard', 'Charizard (Mega X Form)']);
  });

  it('matches word prefixes and substrings', () => {
    expect(find('mime')).toEqual(['Mr. Mime']);
    expect(find('zard')).toEqual(['Charizard', 'Charizard (Mega X Form)']);
  });

  it('ranks a prefix hit above a substring hit', () => {
    const list = [mon('Raichu', 26), mon('Pikachu', 25)];
    expect(names(rankByName(list, 'pika', (p) => p.name))[0]).toBe('Pikachu');
    expect(names(rankByName([mon('Apika', 1), ...list], 'pika', (p) => p.name))).toEqual([
      'Pikachu',
      'Apika',
    ]);
  });

  it('tolerates typos in longer queries', () => {
    expect(find('charmandr')).toEqual(['Charmander']);
    expect(find('pikachoo')).toEqual(['Pikachu']);
    expect(find('pkia')).toEqual([]);
  });

  it('matches every word of the query, in any order ("Mega Manectric")', () => {
    const list = [
      mon('Manectric', 310),
      mon('Manectric (Mega Form)', 310, { dexId: '0310M1' }),
      mon('Mega Bogus', 999),
    ];
    expect(names(rankByName(list, 'mega manectric', (p) => p.name))).toEqual([
      'Manectric (Mega Form)',
    ]);
    expect(find('mega charizard')).toEqual(['Charizard (Mega X Form)']);
    expect(find('Mega Charizard X')).toEqual(['Charizard (Mega X Form)']);
    expect(find('mega char')).toEqual(['Charizard (Mega X Form)']);
    expect(find('alolan vulpix')).toEqual(['Vulpix (Alolan Form)']);
    expect(find('mega pikachu')).toEqual([]);
  });

  it('only falls back to typo matches when nothing else matches', () => {
    const list = [mon('Chansey', 113), mon('Charmander', 4), mon('Sharpedo', 319)];
    expect(names(rankByName(list, 'char', (p) => p.name))).toEqual(['Charmander']);
    expect(names(rankByName(list, 'chans', (p) => p.name))).toEqual(['Chansey']);
    expect(names(rankByName(list, 'sharpdo', (p) => p.name))).toEqual(['Sharpedo']);
  });

  it('ignores accents and punctuation', () => {
    expect(find('farfetchd')).toEqual(["Farfetch'd"]);
    expect(find("farfetch'd")).toEqual(["Farfetch'd"]);
    expect(find('flabebe')).toEqual(['Flabébé']);
  });

  it('finds by number, with or without # and leading zeros', () => {
    for (const q of ['6', '#6', '006']) {
      expect(find(q)).toEqual(['Charizard', 'Charizard (Mega X Form)']);
    }
  });

  it('finds by DexID', () => {
    expect(find('0037a')).toEqual(['Vulpix (Alolan Form)']);
  });

  it('falls back to names when no number matches', () => {
    expect(find('10')).toEqual(['Zygarde 10%']);
  });

  it('returns everything for a blank query', () => {
    expect(searchPokemon(INDEX, '')).toEqual(INDEX);
    expect(searchPokemon(INDEX, '   ')).toEqual(INDEX);
  });
});

describe('filterPokemon', () => {
  it('filters by type', () => {
    expect(names(filterPokemon(INDEX, { type: 'Fire' }))).toEqual([
      'Charmander',
      'Charizard',
      'Charizard (Mega X Form)',
    ]);
  });

  it('filters by legendary, good starter and suggested rank', () => {
    expect(names(filterPokemon(INDEX, { legendary: true }))).toEqual(['Zygarde 10%']);
    expect(names(filterPokemon(INDEX, { goodStarter: true }))).toEqual(['Charmander']);
    expect(names(filterPokemon(INDEX, { rank: 'Rookie' }))).toEqual(['Pikachu']);
  });

  it('keeps everything with no filters, and combines filters with AND', () => {
    expect(filterPokemon(INDEX, {})).toEqual(INDEX);
    expect(names(filterPokemon(INDEX, { type: 'Fire', rank: 'Expert' }))).toEqual(['Charizard']);
  });
});
