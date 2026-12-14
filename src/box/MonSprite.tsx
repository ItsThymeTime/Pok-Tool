import type { PokemonSummary } from '../data/types';
import { Sprite } from '../dex/components/Sprite';
import type { PokemonSheet } from '../game/pokemonSheet';
import { displayName } from '../sheet/useSheet';
import styles from './box.module.css';

/** A saved Pokémon's sprite, or its saved name when the species is no longer in the dataset. */
export function MonSprite({
  sheet,
  summary,
  size,
}: {
  sheet: PokemonSheet;
  summary: PokemonSummary | undefined;
  size: number;
}) {
  return summary ? (
    <Sprite image={summary.image} size={size} />
  ) : (
    <span className={styles.missing}>{displayName(sheet)}</span>
  );
}
