import { useId } from 'react';
import { useScrollScreenToTop } from '../../shell/screen';
import styles from '../dex.module.css';

interface SearchBoxProps {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}

/** The device-style search bar. It stays at the top of the screen while the results scroll. */
export function SearchBox({ label, placeholder, value, onChange }: SearchBoxProps) {
  const id = useId();
  const scrollToTop = useScrollScreenToTop();
  return (
    <div className={styles.searchBar}>
      <div className={styles.search}>
        <label htmlFor={id} className={styles.visuallyHidden}>
          {label}
        </label>
        <input
          id={id}
          type="search"
          placeholder={placeholder}
          value={value}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            onChange(e.target.value);
            // A new search starts from its first result.
            scrollToTop();
          }}
        />
      </div>
    </div>
  );
}
