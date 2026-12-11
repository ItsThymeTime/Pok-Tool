import { useRef, type ReactNode } from 'react';
import styles from './DeviceShell.module.css';
import { NavBar } from './NavBar';
import { useScreenScroll } from './useScreenScroll';

/** The Pokédex device frame every screen renders inside. */
export function DeviceShell({ children }: { children: ReactNode }) {
  const screenRef = useRef<HTMLElement>(null);
  useScreenScroll(screenRef);
  return (
    <div className={styles.page}>
      <div className={styles.device}>
        <header className={styles.top}>
          <div className={styles.lens} aria-hidden="true" />
          <div className={styles.leds} aria-hidden="true">
            <span className={`${styles.led} ${styles.red}`} />
            <span className={`${styles.led} ${styles.yellow}`} />
            <span className={`${styles.led} ${styles.green}`} />
          </div>
          <div className={styles.brand}>PokéTool</div>
        </header>
        <NavBar />
        <div className={styles.bezel}>
          <main ref={screenRef} className={styles.screen}>
            {children}
          </main>
          {/* Opens the dice drawer in Phase 2. */}
          <button type="button" className={styles.diceTab}>
            <span className={styles.die} aria-hidden="true" />
            Roll dice
          </button>
        </div>
        <div className={styles.grille} aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      </div>
    </div>
  );
}
