import { use, useMemo } from 'react';
import { Link } from 'react-router';
import { loadMoves } from '../../data/client';
import type { MoveRecord } from '../../data/records';
import { ResultList } from '../components/ResultList';
import { SearchBox } from '../components/SearchBox';
import { TypeBadge } from '../components/TypeBadge';
import styles from '../dex.module.css';
import { moveHref } from '../links';
import { rankByName } from '../search';
import { useSearchQuery } from '../useUrlState';

const distinct = (values: string[]) => [...new Set(values)].sort();

/** Move search: name, type and category. */
export function MoveSearchScreen() {
  const moves = use(loadMoves());
  const { query, setQuery, deferred, params, update } = useSearchQuery();
  const type = params.get('type') ?? '';
  const category = params.get('category') ?? '';
  const types = useMemo(() => distinct(moves.map((m) => m.Type)), [moves]);
  const categories = useMemo(() => distinct(moves.map((m) => m.Category)), [moves]);

  const results = useMemo(
    () =>
      rankByName(moves, deferred, (m) => m.Name).filter(
        (m) => (!type || m.Type === type) && (!category || m.Category === category),
      ),
    [moves, deferred, type, category],
  );

  return (
    <section>
      <h1 className="screen-title">
        <span>Moves</span>{' '}
        <small>
          {results.length} {results.length === 1 ? 'move' : 'moves'}
        </small>
      </h1>
      <SearchBox
        label="Search moves"
        placeholder="Search moves by name…"
        value={query}
        onChange={setQuery}
      />
      <div className={styles.filters}>
        <label className={styles.visuallyHidden} htmlFor="move-type">
          Type
        </label>
        <select
          id="move-type"
          className={type ? `${styles.chip} ${styles.chipOn}` : styles.chip}
          value={type}
          onChange={(e) => update({ type: e.target.value })}
        >
          <option value="">All types</option>
          {types.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <label className={styles.visuallyHidden} htmlFor="move-category">
          Category
        </label>
        <select
          id="move-category"
          className={category ? `${styles.chip} ${styles.chipOn}` : styles.chip}
          value={category}
          onChange={(e) => update({ category: e.target.value })}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <ResultList
        key={`${deferred}|${params.toString()}`}
        className={styles.rows}
        items={results}
        itemKey={(m) => m._id}
        render={(m) => <MoveRow move={m} />}
        empty="No moves match."
      />
    </section>
  );
}

function MoveRow({ move }: { move: MoveRecord }) {
  return (
    <Link className={styles.row} to={moveHref(move._id)}>
      <span className={styles.rowName} data-name>
        {move.Name.trim()}
      </span>
      <TypeBadge type={move.Type} />
      <span className={styles.rowMeta}>{move.Category}</span>
      <span className={styles.rowMeta}>Power {move.Power}</span>
    </Link>
  );
}
