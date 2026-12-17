import { useCallback, useRef, type ReactNode } from 'react';
import { useDice } from '../dice/DiceContext';
import { DiceDrawer } from '../dice/DiceDrawer';
import { DiceProvider } from '../dice/DiceProvider';
import { GmProvider } from '../gm/GmProvider';
import { Link } from 'react-router';
import { SaveProvider } from '../save/SaveProvider';
import { defaultSaveStore } from '../save/store';
import styles from './DeviceShell.module.css';
import { NavBar } from './NavBar';
import { SaveErrorBanner } from './SaveErrorBanner';
import { ScrollScreenToTopContext } from './screen';
import { useScreenScroll } from './useScreenScroll';

/** The Pokédex device frame every screen renders inside. */
export function DeviceShell({ children }: { children: ReactNode }) {
  return (
    <SaveProvider store={defaultSaveStore()}>
      <DiceProvider>
        <GmProvider>
          <Device>{children}</Device>
        </GmProvider>
      </DiceProvider>
    </SaveProvider>
  );
}

function Device({ children }: { children: ReactNode }) {
  const dice = useDice();
  const screenRef = useRef<HTMLElement>(null);
  useScreenScroll(screenRef);
  const scrollToTop = useCallback(() => {
    if (screenRef.current) screenRef.current.scrollTop = 0;
  }, []);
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
          <Link to="/options" className={styles.gear} aria-label="Options">
            <span aria-hidden="true">⚙</span>
          </Link>
        </header>
        <NavBar />
        <div className={styles.bezel}>
          {/* The glass is fixed; content scrolls inside it and fades at the edges. */}
          <div className={styles.screen}>
            <SaveErrorBanner />
            <main ref={screenRef} className={styles.screenScroll}>
              <ScrollScreenToTopContext value={scrollToTop}>{children}</ScrollScreenToTopContext>
            </main>
            <DiceDrawer />
          </div>
          <button
            type="button"
            className={styles.diceTab}
            aria-expanded={dice.isOpen}
            onClick={dice.toggle}
          >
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
