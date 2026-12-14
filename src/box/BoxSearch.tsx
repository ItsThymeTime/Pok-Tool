import { useState } from 'react';
import type { PokemonSummary } from '../data/types';
import type { PokemonSheet } from '../game/pokemonSheet';
import { slotLabel } from '../save/slots';
import { displayName } from '../sheet/useSheet';
import styles from './box.module.css';
import { RESULT_SPRITE_SIZE } from './limits';
import { monLabel } from './monLabel';
import { MonSprite } from './MonSprite';
import { searchPokemon } from './search';

/** A search box over the party and every box; pressing a result chooses it. */
export function BoxSearch({
  pokemon,
  names,
  summaries,
  onChoose,
}: {
  pokemon: PokemonSheet[];
  names: string[] | undefined;
  summaries: Map<string, PokemonSummary>;
  onChoose(sheet: PokemonSheet): void;
}) {
  const [query, setQuery] = useState('');
  const results = searchPokemon(pokemon, query);
  return (
    <div className={styles.search}>
      <input
        type="search"
        className={styles.searchInput}
        aria-label="Search your Pokémon"
        placeholder="Search your Pokémon"
        value={query}
        autoFocus
        onChange={(e) => setQuery(e.target.value)}
      />
      {query.trim() &&
        (results.length > 0 ? (
          <ul aria-label="Search results" className={styles.results}>
            {results.map((sheet) => {
              const where = slotLabel(sheet.slot, names);
              return (
                <li key={sheet.uid}>
                  <button
                    type="button"
                    className={styles.result}
                    aria-label={`${monLabel(sheet)}, ${where}`}
                    onClick={() => onChoose(sheet)}
                  >
                    <MonSprite
                      sheet={sheet}
                      summary={summaries.get(sheet.speciesId)}
                      size={RESULT_SPRITE_SIZE}
                    />
                    <span className={styles.resultName}>{displayName(sheet)}</span>
                    <span className={styles.rank}>{sheet.rank}</span>
                    <span className={styles.resultWhere}>{where}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className={styles.hint}>No Pokémon match.</p>
        ))}
    </div>
  );
}
