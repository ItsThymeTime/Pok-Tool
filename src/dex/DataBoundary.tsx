import { Component, Suspense, useState, type ReactNode } from 'react';
import { useLocation, useNavigationType } from 'react-router';
import { clearDataCache } from '../data/client';
import styles from './dex.module.css';
import { isSearchEdit } from './useUrlState';

interface CatcherProps {
  children: ReactNode;
  onRetry: () => void;
}

class ErrorCatcher extends Component<CatcherProps, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className={styles.error} role="alert">
        <h2>Couldn&apos;t read the Pokédex data.</h2>
        <p>{error.message}</p>
        <button type="button" className={styles.chip} onClick={this.props.onRetry}>
          Retry
        </button>
      </div>
    );
  }
}

/** Shows "Scanning…" while data loads, and an error with Retry if it fails. */
export function DataBoundary({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigationType = useNavigationType();
  // Remount the screen for every navigation except its own search edits, so a
  // search box always matches the URL after a tab tap or Back.
  const [screenKey, setScreenKey] = useState(location.key);
  const [seenKey, setSeenKey] = useState(location.key);
  if (location.key !== seenKey) {
    setSeenKey(location.key);
    if (!isSearchEdit(location.state, navigationType)) setScreenKey(location.key);
  }
  const [attempt, setAttempt] = useState(0);
  const retry = () => {
    clearDataCache();
    setAttempt((n) => n + 1);
  };
  return (
    // A new page or a retry starts with a fresh boundary.
    <ErrorCatcher key={`${screenKey}#${attempt}`} onRetry={retry}>
      <Suspense
        fallback={
          <p className={styles.status} role="status">
            Scanning…
          </p>
        }
      >
        {children}
      </Suspense>
    </ErrorCatcher>
  );
}
