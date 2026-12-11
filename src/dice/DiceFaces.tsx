import styles from './dice.module.css';

interface DiceFacesProps {
  faces: number[];
  /** Which faces count (successes, or a Chance Dice trigger). */
  isHit: (face: number) => boolean;
}

/** A row of rolled dice, with the ones that count highlighted. */
export function DiceFaces({ faces, isHit }: DiceFacesProps) {
  return (
    <ul aria-label="Dice" className={styles.faces}>
      {faces.map((face, i) => (
        // The list never reorders, so the index is a stable key.
        <li key={i} className={styles.face} data-hit={isHit(face) || undefined}>
          {face}
        </li>
      ))}
    </ul>
  );
}
