import { useId, type ReactNode } from 'react';
import styles from '../dex.module.css';

/** A titled white panel; a landmark region named by its title. */
export function Panel({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className={styles.panel} aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}
