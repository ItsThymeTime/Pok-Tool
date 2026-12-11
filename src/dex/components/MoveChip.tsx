import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import type { MoveRecord } from '../../data/records';
import { typeColor } from '../../theme/typeColors';
import styles from '../dex.module.css';
import { moveHref } from '../links';

/** A move link with a type-colored dot; plain text when the move isn't in the data. */
export function MoveChip({ move, name }: { move: MoveRecord | undefined; name: string }) {
  if (!move) return <span className={styles.move}>{name.trim()}</span>;
  return (
    <Link
      className={styles.move}
      style={{ '--type': typeColor(move.Type) } as CSSProperties}
      to={moveHref(move._id)}
      title={move.Type}
    >
      <i aria-hidden="true" />
      {move.Name.trim()}
    </Link>
  );
}
