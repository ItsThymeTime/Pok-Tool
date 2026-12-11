import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { PokemonSummary } from '../../data/types';
import styles from '../dex.module.css';
import { pokemonHref } from '../links';
import { Sprite } from './Sprite';
import { TypeBadge } from './TypeBadge';

const CARD_SPRITE_SIZE = 60;

/** A Pokémon result card linking to its entry. `tag` adds a note such as "Hidden". */
export function PokemonCard({ pokemon, tag }: { pokemon: PokemonSummary; tag?: ReactNode }) {
  return (
    <Link className={styles.card} to={pokemonHref(pokemon.file)}>
      <Sprite image={pokemon.image} size={CARD_SPRITE_SIZE} />
      <div>
        <div className={styles.num}>
          #{pokemon.dexId}
          {tag}
        </div>
        <div className={styles.name}>{pokemon.name}</div>
        {pokemon.types.map((t) => (
          <TypeBadge key={t} type={t} />
        ))}
      </div>
    </Link>
  );
}
