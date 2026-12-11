import { NavLink } from 'react-router';
import { useDice } from '../dice/DiceContext';
import styles from './DeviceShell.module.css';

const navClass = (active: boolean) =>
  active ? `${styles.navButton} ${styles.active}` : styles.navButton;

function ScreenButton({ to, label }: { to: string; label: string }) {
  return (
    <NavLink to={to} className={({ isActive }) => navClass(isActive)}>
      {label}
    </NavLink>
  );
}

/** The device's main buttons. */
export function NavBar() {
  const dice = useDice();
  return (
    <nav className={styles.nav} aria-label="Main">
      <ScreenButton to="/dex" label="Dex" />
      <ScreenButton to="/box" label="Box" />
      {/* Dice opens the drawer over the current screen rather than going to a page. */}
      <button
        type="button"
        className={navClass(dice.isOpen)}
        aria-expanded={dice.isOpen}
        onClick={dice.toggle}
      >
        Dice
      </button>
      <ScreenButton to="/gm" label="GM" />
    </nav>
  );
}
