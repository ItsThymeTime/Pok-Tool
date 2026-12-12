import { describe, expect, it } from 'vitest';
import { failNextFetch, useFixtureData } from '../test/fixtureData';
import {
  clearDataCache,
  loadAbilities,
  loadItems,
  loadMoves,
  loadNatures,
  loadPokemonIndex,
  spriteUrl,
} from './client';

describe('data client', () => {
  useFixtureData();

  it('loads the Pokémon index, sorted by number', async () => {
    const index = await loadPokemonIndex();
    expect(index).toHaveLength(11);
    expect(index[0].id).toBe("farfetch'd");
  });

  it('loads items and natures', async () => {
    expect((await loadItems()).map((i) => i.Name)).toEqual([
      'Abomasite',
      'Hyper Potion',
      'Potion',
      'Super Potion',
    ]);
    expect((await loadNatures()).map((n) => n.Name)).toEqual(['Adamant']);
  });

  it('fetches each file once', () => {
    expect(loadMoves()).toBe(loadMoves());
  });

  it('keeps a failed fetch until the cache is cleared', async () => {
    failNextFetch(404);
    await expect(loadAbilities()).rejects.toThrow(/Couldn't load abilities\.json \(404\)/);
    await expect(loadAbilities()).rejects.toThrow(/404/);
    clearDataCache();
    await expect(loadAbilities()).resolves.toHaveLength(14);
  });
});

describe('spriteUrl', () => {
  it('points at the Book sprite pinned to the dataset commit', () => {
    expect(spriteUrl('abc', 'a b.png')).toBe(
      'https://raw.githubusercontent.com/Pokerole-Software-Development/Pokerole-Data/abc/images/BookSprites/a%20b.png',
    );
  });

  it("swaps in a correct image where the dataset's Book sprite is another Pokémon", () => {
    // BookSprites/egg.png is Alolan Exeggutor, and there's no Book egg: use the Home sprite.
    expect(spriteUrl('abc', 'egg.png')).toBe(
      'https://raw.githubusercontent.com/Pokerole-Software-Development/Pokerole-Data/abc/images/HomeSprites/egg.png',
    );
    // BookSprites/sceptile-mega-form.png is plain Sceptile; the Mega's Book art is sceptilemega.png.
    expect(spriteUrl('abc', 'sceptile-mega-form.png')).toMatch(
      /\/abc\/images\/BookSprites\/sceptilemega\.png$/,
    );
  });
});
