import { useRef, useState } from 'react';
import styles from './box.module.css';
import { BOX_NAME_MAX_LENGTH } from './limits';

/**
 * The box's name; pressing it opens a text field. Enter or leaving the field saves,
 * Escape cancels. A name that hasn't changed isn't saved.
 */
export function BoxTitle({ name, onRename }: { name: string; onRename(name: string): void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  // Set once the field is done with, so a blur after Enter or Escape doesn't save again.
  const done = useRef(false);

  const open = () => {
    done.current = false;
    setDraft(name);
    setEditing(true);
  };
  const finish = (save: boolean) => {
    if (done.current) return;
    done.current = true;
    if (save && draft.trim() !== name) onRename(draft);
    setEditing(false);
  };

  if (!editing) {
    return (
      <h2 className={styles.boxname}>
        <button
          type="button"
          className={styles.boxnameButton}
          aria-label={`Rename ${name}`}
          onClick={open}
        >
          {name}
        </button>
      </h2>
    );
  }
  return (
    <form
      className={styles.boxname}
      onSubmit={(e) => {
        e.preventDefault();
        finish(true);
      }}
    >
      <input
        className={styles.boxnameInput}
        aria-label="Box name"
        value={draft}
        maxLength={BOX_NAME_MAX_LENGTH}
        // The field opens because the player pressed the name, so focus belongs in it.
        autoFocus
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => finish(true)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') finish(false);
        }}
      />
    </form>
  );
}
