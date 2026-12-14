import { Link } from 'react-router';
import { sheetHref } from '../dex/links';
import type { PokemonSheet } from '../game/pokemonSheet';
import { displayName } from '../sheet/useSheet';
import styles from './box.module.css';

/** The selected Pokémon with Open sheet and Cancel, or how to move one; then any refusal. */
export function SelectionBar({
  selected,
  message,
  showHint,
  onCancel,
}: {
  selected: PokemonSheet | undefined;
  message: string;
  showHint: boolean;
  onCancel(): void;
}) {
  return (
    <>
      {selected ? (
        <section aria-label="Selected" className={styles.selection}>
          <span className={styles.selectionName}>
            {displayName(selected)} · {selected.rank}
          </span>
          <Link to={sheetHref(selected.uid)} className={styles.barButton}>
            Open sheet
          </Link>
          <button type="button" className={styles.barButton} onClick={onCancel}>
            Cancel
          </button>
        </section>
      ) : (
        showHint && (
          <p className={styles.hint}>
            Tap a Pokémon to select it, then tap a slot to move it there.
          </p>
        )
      )}
      <p role="status" className={styles.refusal}>
        {message}
      </p>
    </>
  );
}
