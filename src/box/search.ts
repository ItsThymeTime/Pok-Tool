import { normalizeName } from '../data/normalize';
import type { PokemonSheet, Slot } from '../game/pokemonSheet';
import { displayName } from '../sheet/useSheet';

/** Party first, then each box, each in slot order. */
function slotOrder(a: Slot, b: Slot): number {
  const group = (s: Slot) => (s.area === 'party' ? -1 : s.box);
  return group(a) - group(b) || a.index - b.index;
}

/** The Pokémon whose display name or species name contains the query (accents and case ignored). */
export function searchPokemon(pokemon: readonly PokemonSheet[], query: string): PokemonSheet[] {
  const q = normalizeName(query);
  if (!q) return [];
  return pokemon
    .filter((p) => [displayName(p), p.speciesName].some((name) => normalizeName(name).includes(q)))
    .sort((a, b) => slotOrder(a.slot, b.slot));
}
