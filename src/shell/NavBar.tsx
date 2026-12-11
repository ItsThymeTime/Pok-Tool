import { NavLink } from 'react-router';
import styles from './DeviceShell.module.css';

const BUTTONS = [
  { to: '/dex', label: 'Dex' },
  { to: '/box', label: 'Box' },
  { to: '/dice', label: 'Dice' },
  { to: '/gm', label: 'GM' },
];

/** The device's main buttons. */
export function NavBar() {
  return (
    <nav className={styles.nav} aria-label="Main">
      {BUTTONS.map(({ to, label }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            isActive ? `${styles.navButton} ${styles.active}` : styles.navButton
          }
        >
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
