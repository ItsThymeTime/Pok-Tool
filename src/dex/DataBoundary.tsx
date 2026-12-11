import { Component, Suspense, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { clearDataCache } from '../data/client';
import styles from './dex.module.css';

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
  const { pathname } = useLocation();
  const [attempt, setAttempt] = useState(0);
  const retry = () => {
    clearDataCache();
    setAttempt((n) => n + 1);
  };
  return (
    // A new page or a retry starts with a fresh boundary.
    <ErrorCatcher key={`${pathname}#${attempt}`} onRetry={retry}>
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
