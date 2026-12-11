import { Link, Outlet, useLocation } from 'react-router';
import { DataBoundary } from './DataBoundary';
import styles from './dex.module.css';

const TABS = [
  {
    to: '/dex',
    label: 'Pokémon',
    active: (p: string) => p === '/dex' || p.startsWith('/dex/pokemon'),
  },
  { to: '/dex/moves', label: 'Moves', active: (p: string) => p.startsWith('/dex/moves') },
  {
    to: '/dex/abilities',
    label: 'Abilities',
    active: (p: string) => p.startsWith('/dex/abilities'),
  },
];

/** Every Dex screen: section tabs, then the screen inside a data boundary. */
export function DexLayout() {
  const { pathname } = useLocation();
  return (
    <>
      <nav className={styles.tabs} aria-label="Pokédex sections">
        {TABS.map(({ to, label, active }) => {
          const on = active(pathname);
          return (
            <Link
              key={to}
              to={to}
              className={on ? `${styles.chip} ${styles.chipOn}` : styles.chip}
              aria-current={on ? 'page' : undefined}
            >
              {label}
            </Link>
          );
        })}
      </nav>
      <DataBoundary>
        <Outlet />
      </DataBoundary>
    </>
  );
}
