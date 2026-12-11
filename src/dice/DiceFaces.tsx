import type { CSSProperties } from 'react';
import styles from './dice.module.css';

interface DiceFacesProps {
  faces: number[];
  /** Which faces count (successes, or a Chance Dice trigger). */
  isHit: (face: number) => boolean;
  /** Tumble the dice in (the live result; not the history). Give a new `key` per roll. */
  animate?: boolean;
}

/** A row of rolled dice, with the ones that count highlighted. */
export function DiceFaces({ faces, isHit, animate = false }: DiceFacesProps) {
  return (
    <ul aria-label="Dice" className={animate ? `${styles.faces} ${styles.rolling}` : styles.faces}>
      {faces.map((face, i) => (
        // The list never reorders, so the index is a stable key.
        <li
          key={i}
          className={styles.face}
          data-hit={isHit(face) || undefined}
          // Staggers each die's tumble.
          style={{ '--i': i } as CSSProperties}
        >
          {face}
        </li>
      ))}
    </ul>
  );
}
