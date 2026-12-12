import { useState } from 'react';
import dex from '../dex/dex.module.css';
import styles from './sheet.module.css';

/** A text input with an add button. Blank text is ignored; the input clears after adding. */
export function AddRow({
  label,
  placeholder,
  button,
  onAdd,
  list,
}: {
  label: string;
  placeholder: string;
  button: string;
  onAdd: (text: string) => void;
  /** The id of a datalist of suggestions. */
  list?: string;
}) {
  const [text, setText] = useState('');
  return (
    <form
      className={styles.addRow}
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim() === '') return;
        onAdd(text.trim());
        setText('');
      }}
    >
      <input
        className={styles.input}
        aria-label={label}
        placeholder={placeholder}
        list={list}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button type="submit" className={dex.chip}>
        {button}
      </button>
    </form>
  );
}
