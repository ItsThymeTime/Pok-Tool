import { use, useMemo } from 'react';
import { loadPokemonIndex } from '../../data/client';
import { RANKS, type Rank } from '../../rules/ranks';
import { POKEMON_TYPES } from '../../theme/typeColors';
import { PokemonCard } from '../components/PokemonCard';
import { ResultList } from '../components/ResultList';
import { SearchBox } from '../components/SearchBox';
import styles from '../dex.module.css';
import { filterPokemon, searchPokemon } from '../search';
import { useSearchQuery } from '../useUrlState';

const isRank = (s: string | null): s is Rank => RANKS.includes(s as Rank);

/** Pokédex home: search by name or number, filter by type, rank, legendary, good starter. */
export function PokemonSearchScreen() {
  const index = use(loadPokemonIndex());
  const { query, setQuery, deferred: deferredQuery, params, update } = useSearchQuery();

  const type = params.get('type') ?? '';
  const rankParam = params.get('rank');
  const rank = isRank(rankParam) ? rankParam : undefined;
  const legendary = params.get('legendary') === '1';
  const goodStarter = params.get('starter') === '1';

  const results = useMemo(
    () =>
      filterPokemon(searchPokemon(index, deferredQuery), {
        type: type || undefined,
        rank,
        legendary,
        goodStarter,
      }),
    [index, deferredQuery, type, rank, legendary, goodStarter],
  );

  const toggle = (key: string, on: boolean, label: string) => (
    <button
      type="button"
      className={on ? `${styles.chip} ${styles.chipOn}` : styles.chip}
      aria-pressed={on}
      onClick={() => update({ [key]: on ? undefined : '1' })}
    >
      {label}
    </button>
  );

  return (
    <section>
      <h1 className="screen-title">
        <span>Pokédex</span>{' '}
        <small>
          {results.length} {results.length === 1 ? 'entry' : 'entries'}
        </small>
      </h1>
      <SearchBox
        label="Search Pokémon"
        placeholder="Search by name or number…"
        value={query}
        onChange={setQuery}
      />
      <div className={styles.filters}>
        <label className={styles.visuallyHidden} htmlFor="dex-type">
          Type
        </label>
        <select
          id="dex-type"
          className={type ? `${styles.chip} ${styles.chipOn}` : styles.chip}
          value={type}
          onChange={(e) => update({ type: e.target.value })}
        >
          <option value="">All types</option>
          {POKEMON_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <label className={styles.visuallyHidden} htmlFor="dex-rank">
          Suggested rank
        </label>
        <select
          id="dex-rank"
          className={rank ? `${styles.chip} ${styles.chipOn}` : styles.chip}
          value={rank ?? ''}
          onChange={(e) => update({ rank: e.target.value })}
        >
          <option value="">All ranks</option>
          {RANKS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        {toggle('legendary', legendary, 'Legendary')}
        {toggle('starter', goodStarter, 'Good starter')}
      </div>
      <ResultList
        key={`${deferredQuery}|${params.toString()}`}
        items={results}
        itemKey={(p) => p.id}
        render={(p) => <PokemonCard pokemon={p} />}
        empty="No Pokémon match."
      />
    </section>
  );
}
