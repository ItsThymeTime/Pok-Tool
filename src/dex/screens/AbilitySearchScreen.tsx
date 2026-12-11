import { use, useMemo } from 'react';
import { Link } from 'react-router';
import { loadAbilities } from '../../data/client';
import { ResultList } from '../components/ResultList';
import { SearchBox } from '../components/SearchBox';
import styles from '../dex.module.css';
import { abilityHref } from '../links';
import { rankByName } from '../search';
import { useSearchQuery } from '../useUrlState';

/** Ability search by name. */
export function AbilitySearchScreen() {
  const abilities = use(loadAbilities());
  const { query, setQuery, deferred } = useSearchQuery();
  const results = useMemo(
    () => rankByName(abilities, deferred, (a) => a.Name),
    [abilities, deferred],
  );
  return (
    <section>
      <h1 className="screen-title">
        <span>Abilities</span>{' '}
        <small>
          {results.length} {results.length === 1 ? 'ability' : 'abilities'}
        </small>
      </h1>
      <SearchBox
        label="Search abilities"
        placeholder="Search abilities by name…"
        value={query}
        onChange={setQuery}
      />
      <div className={styles.spacer} />
      <ResultList
        key={deferred}
        className={styles.rows}
        items={results}
        itemKey={(a) => a._id}
        render={(a) => (
          <Link className={styles.row} to={abilityHref(a._id)}>
            <span className={styles.rowName}>{a.Name}</span>
            <span className={styles.rowText}>{a.Effect}</span>
          </Link>
        )}
        empty="No abilities match."
      />
    </section>
  );
}
