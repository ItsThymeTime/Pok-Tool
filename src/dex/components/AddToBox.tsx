import { useId, useState } from 'react';
import { Link } from 'react-router';
import type { PokemonRecord } from '../../data/records';
import { BOX_COUNT, RANKS, type Rank } from '../../rules';
import { slotLabel } from '../../save/slots';
import { useSave } from '../../save/SaveContext';
import styles from '../dex.module.css';
import { sheetHref } from '../links';

type Outcome = { kind: 'added'; uid: string; where: string } | { kind: 'full' } | null;

/** "Add to Box": opens a small form (rank, Add) that saves a new Pokémon sheet. */
export function AddToBox({
  species,
  suggestedRank,
}: {
  species: PokemonRecord;
  suggestedRank: Rank;
}) {
  const { addPokemon } = useSave();
  const rankId = useId();
  const [open, setOpen] = useState(false);
  const [rank, setRank] = useState<Rank>(suggestedRank);
  const [outcome, setOutcome] = useState<Outcome>(null);

  const add = () => {
    const result = addPokemon(species, rank);
    setOutcome(
      result.ok
        ? { kind: 'added', uid: result.uid, where: slotLabel(result.slot) }
        : { kind: 'full' },
    );
    setOpen(false);
  };

  return (
    <div className={styles.addToBox}>
      {open ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <label htmlFor={rankId}>Rank</label>{' '}
          <select
            id={rankId}
            className={styles.chip}
            value={rank}
            onChange={(e) => setRank(e.target.value as Rank)}
          >
            {RANKS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>{' '}
          <button type="submit" className={`${styles.chip} ${styles.chipOn}`}>
            Add
          </button>
        </form>
      ) : (
        <button
          type="button"
          className={`${styles.chip} ${styles.chipOn}`}
          onClick={() => {
            setOutcome(null);
            setOpen(true);
          }}
        >
          Add to Box
        </button>
      )}
      {outcome?.kind === 'added' && (
        <p role="status">
          Added {species.Name} to your {outcome.where}.{' '}
          <Link to={sheetHref(outcome.uid)}>Open sheet</Link>
        </p>
      )}
      {outcome?.kind === 'full' && (
        <p role="status">Your party and all {BOX_COUNT} boxes are full.</p>
      )}
    </div>
  );
}
