import { useCallback, useDeferredValue, useState } from 'react';
import { useSearchParams } from 'react-router';

/**
 * Search/filter state kept in the URL, so Back returns to the same list.
 * `update` sets or (with '' / undefined) removes params, replacing the history entry.
 */
export function useUrlState() {
  const [params, setParams] = useSearchParams();
  const update = useCallback(
    (changes: Record<string, string | undefined>) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace: true, state: { [SEARCH_EDIT]: true } },
      ),
    [setParams],
  );
  return [params, update] as const;
}

/** Marks history entries written by a screen's own search/filter edits. */
export const SEARCH_EDIT = 'poketoolSearchEdit';

/** True when the current location came from a screen editing its own search params. */
export function isSearchEdit(state: unknown, navigationType: string): boolean {
  return (
    navigationType === 'REPLACE' &&
    typeof state === 'object' &&
    state !== null &&
    (state as Record<string, unknown>)[SEARCH_EDIT] === true
  );
}

/**
 * A search box's text, kept in the `q` URL param. The input stays responsive:
 * `deferred` is the value to filter with.
 */
export function useSearchQuery() {
  const [params, update] = useUrlState();
  const [query, setQueryState] = useState(params.get('q') ?? '');
  const deferred = useDeferredValue(query);
  const setQuery = (q: string) => {
    setQueryState(q);
    update({ q });
  };
  return { query, setQuery, deferred, params, update };
}
