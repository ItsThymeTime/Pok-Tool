import { expect, it } from 'vitest';
import { abilityHref, moveHref, pokemonHref } from './links';

it('round-trips ids with punctuation through the URL', () => {
  for (const id of ['curse_(non-ghost)', "forest's-curse", 'zygarde-10%']) {
    expect(decodeURIComponent(moveHref(id).split('/').pop()!)).toBe(id);
    expect(decodeURIComponent(abilityHref(id).split('/').pop()!)).toBe(id);
  }
});

it('builds Dex paths', () => {
  expect(pokemonHref('farfetch-d')).toBe('/dex/pokemon/farfetch-d');
  expect(moveHref('ember')).toBe('/dex/moves/ember');
  expect(abilityHref('flash-fire')).toBe('/dex/abilities/flash-fire');
});
