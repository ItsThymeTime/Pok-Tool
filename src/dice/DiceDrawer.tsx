import { useEffect, useId, useRef } from 'react';
import { useDice } from './DiceContext';
import styles from './dice.module.css';
import { PoolRoller } from './PoolRoller';

/** The dice roller: a sub-screen that slides up over whatever screen is showing. */
export function DiceDrawer() {
  const { isOpen, close, preset, presetId } = useDice();
  const headingId = useId();
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (isOpen) ref.current?.querySelector<HTMLElement>('button, input, select')?.focus();
  }, [isOpen]);

  if (!isOpen) return null;
  return (
    <section
      ref={ref}
      role="dialog"
      aria-labelledby={headingId}
      className={styles.drawer}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          close();
        }
      }}
    >
      <header className={styles.header}>
        <h2 id={headingId} className={styles.title}>
          Dice
        </h2>
        <button type="button" className={styles.close} aria-label="Close dice" onClick={close}>
          ×
        </button>
      </header>
      <PoolRoller key={presetId} preset={preset} />
    </section>
  );
}
