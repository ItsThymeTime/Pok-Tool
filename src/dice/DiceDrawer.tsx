import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { ChanceRoller } from './ChanceRoller';
import { useDice } from './DiceContext';
import styles from './dice.module.css';
import { PoolRoller } from './PoolRoller';
import { RollHistory } from './RollHistory';

type Mode = 'pool' | 'chance';
const MODES: { mode: Mode; label: string }[] = [
  { mode: 'pool', label: 'Pool' },
  { mode: 'chance', label: 'Chance dice' },
];

/**
 * The dice roller: a sub-screen that slides up over whatever screen is showing.
 * It stays mounted while closed (just hidden), so the roller keeps its settings and
 * last result between uses.
 */
export function DiceDrawer() {
  const { isOpen, close, preset, presetId } = useDice();
  const headingId = useId();
  const tabsId = useId();
  const ref = useRef<HTMLElement>(null);
  // The chosen mode holds until another screen opens the roller with a pool.
  const [choice, setChoice] = useState<{ mode: Mode; presetId: number }>({
    mode: 'pool',
    presetId,
  });
  const mode = choice.presetId === presetId ? choice.mode : 'pool';
  const choose = (next: Mode) => setChoice({ mode: next, presetId });

  useEffect(() => {
    // preventScroll: the drawer starts its slide below the glass, and a plain focus() would
    // scroll the glass frame to show it, bouncing the whole screen.
    if (isOpen)
      ref.current
        ?.querySelector<HTMLElement>('button, input, select')
        ?.focus({ preventScroll: true });
  }, [isOpen]);

  // Left/Right move between the tabs, as in the usual tabs pattern.
  const onTabKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const next = mode === 'pool' ? 'chance' : 'pool';
    choose(next);
    document.getElementById(`${tabsId}-${next}`)?.focus();
  };

  return (
    <section
      ref={ref}
      role="dialog"
      aria-labelledby={headingId}
      className={styles.drawer}
      hidden={!isOpen}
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
      <div role="tablist" aria-label="Kind of roll" className={styles.tabs} onKeyDown={onTabKey}>
        {MODES.map((m) => (
          <button
            key={m.mode}
            id={`${tabsId}-${m.mode}`}
            type="button"
            role="tab"
            className={styles.tab}
            aria-selected={mode === m.mode}
            aria-controls={`${tabsId}-${m.mode}-panel`}
            tabIndex={mode === m.mode ? 0 : -1}
            onClick={() => choose(m.mode)}
          >
            {m.label}
          </button>
        ))}
      </div>
      {/* Both rollers stay mounted, so switching tabs keeps each one's settings. */}
      <div
        id={`${tabsId}-pool-panel`}
        role="tabpanel"
        aria-labelledby={`${tabsId}-pool`}
        hidden={mode !== 'pool'}
      >
        <PoolRoller key={presetId} preset={preset} />
      </div>
      <div
        id={`${tabsId}-chance-panel`}
        role="tabpanel"
        aria-labelledby={`${tabsId}-chance`}
        hidden={mode !== 'chance'}
      >
        <ChanceRoller />
      </div>
      <RollHistory />
    </section>
  );
}
