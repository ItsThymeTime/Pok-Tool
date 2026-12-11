import { Link } from 'react-router';
import styles from '../dex.module.css';

interface NotFoundProps {
  /** What the link pointed at, e.g. "Pokémon". */
  what: string;
  backTo: string;
  backLabel: string;
}

/** A stale or mistyped Dex link. */
export function NotFound({ what, backTo, backLabel }: NotFoundProps) {
  return (
    <section className={styles.notFound}>
      <h1>No entry found</h1>
      <p>No {what} matches this link.</p>
      <Link className={styles.chip} to={backTo}>
        {backLabel}
      </Link>
    </section>
  );
}
