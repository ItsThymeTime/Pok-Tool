import { describe, expect, it } from 'vitest';
import { failNextFetch, useFixtureData } from '../test/fixtureData';
import { loadAbilities, loadMoves, loadPokemonIndex, spriteUrl } from './client';

describe('data client', () => {
  useFixtureData();

  it('loads the Pokémon index, sorted by number', async () => {
    const index = await loadPokemonIndex();
    expect(index).toHaveLength(11);
    expect(index[0].id).toBe("farfetch'd");
  });

  it('fetches each file once', () => {
    expect(loadMoves()).toBe(loadMoves());
  });

  it('reports a failed fetch, then retries on the next call', async () => {
    failNextFetch(404);
    await expect(loadAbilities()).rejects.toThrow(/Couldn't load abilities\.json \(404\)/);
    await expect(loadAbilities()).resolves.toHaveLength(14);
  });
});

describe('spriteUrl', () => {
  it('points at the Book sprite pinned to the dataset commit', () => {
    expect(spriteUrl('abc', 'a b.png')).toBe(
      'https://raw.githubusercontent.com/Pokerole-Software-Development/Pokerole-Data/abc/images/BookSprites/a%20b.png',
    );
  });
});
