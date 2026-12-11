import type { CSSProperties } from 'react';
import { typeColor } from '../../theme/typeColors';
import styles from '../dex.module.css';

/** A type pill in the standard type color. */
export function TypeBadge({ type }: { type: string }) {
  return (
    <span className={styles.type} style={{ '--type': typeColor(type) } as CSSProperties}>
      {type}
    </span>
  );
}
