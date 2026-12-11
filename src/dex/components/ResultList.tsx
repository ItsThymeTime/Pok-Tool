import { useState, type ReactNode } from 'react';
import styles from '../dex.module.css';

/** Results shown at first, and added by each "Show more". */
export const RESULTS_PAGE_SIZE = 60;

interface ResultListProps<T> {
  items: T[];
  itemKey: (item: T) => string;
  render: (item: T) => ReactNode;
  /** Shown when `items` is empty. */
  empty: string;
  className?: string;
}

/** A results list that renders a page at a time. Give it a `key` to reset paging on a new search. */
export function ResultList<T>({ items, itemKey, render, empty, className }: ResultListProps<T>) {
  const [limit, setLimit] = useState(RESULTS_PAGE_SIZE);
  if (items.length === 0) return <p className={styles.empty}>{empty}</p>;
  return (
    <>
      <ul className={className ?? styles.grid} aria-label="Results">
        {items.slice(0, limit).map((item) => (
          <li key={itemKey(item)}>{render(item)}</li>
        ))}
      </ul>
      {items.length > limit && (
        <button
          type="button"
          className={`${styles.chip} ${styles.more}`}
          onClick={() => setLimit((n) => n + RESULTS_PAGE_SIZE)}
        >
          Show more ({items.length - limit} left)
        </button>
      )}
    </>
  );
}
