import { useCallback } from 'react';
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
        { replace: true },
      ),
    [setParams],
  );
  return [params, update] as const;
}
