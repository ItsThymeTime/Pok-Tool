import type { PokemonSheet } from '../game/pokemonSheet';
import { displayName } from '../sheet/useSheet';

/** "{name}, {rank}": how a Pokémon's button is named. */
export function monLabel(sheet: PokemonSheet): string {
  return `${displayName(sheet)}, ${sheet.rank}`;
}
