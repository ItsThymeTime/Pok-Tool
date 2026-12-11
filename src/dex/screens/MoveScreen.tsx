import { use } from 'react';
import { useParams } from 'react-router';
import { loadMoveLearners, loadMoves, loadPokemonIndex } from '../../data/client';
import { RANKS } from '../../rules/ranks';
import { NotFound } from '../components/NotFound';
import { Panel } from '../components/Panel';
import { PokemonCard } from '../components/PokemonCard';
import { TypeBadge } from '../components/TypeBadge';
import styles from '../dex.module.css';
import { byId } from '../lookups';

/** "A + B", "A", or a dash when both are empty. */
const pool = (a: string, b: string) => [a, b].filter(Boolean).join(' + ') || '—';

/** A move: `#/dex/moves/<id>`, with every Pokémon that learns it. */
export function MoveScreen() {
  const { id = '' } = useParams();
  const movesP = loadMoves();
  loadMoveLearners();
  loadPokemonIndex();
  const move = byId(use(movesP)).get(id);
  if (!move) return <NotFound what="move" backTo="/dex/moves" backLabel="Back to moves" />;

  const index = use(loadPokemonIndex());
  const summaries = byId(index);
  // Show learners in Dex order (the index is sorted by number).
  const order = new Map(index.map((p, i) => [p.id, i]));
  const learners = [...(use(loadMoveLearners())[move._id] ?? [])].sort(
    (a, b) => (order.get(a.pokemonId) ?? 0) - (order.get(b.pokemonId) ?? 0),
  );
  const count = new Set(learners.map((l) => l.pokemonId)).size;

  return (
    <article>
      <div className="screen-title">
        <span>Move</span>
      </div>
      <div className={styles.plate}>
        <h1 className={styles.plateName}>{move.Name.trim()}</h1>
        <TypeBadge type={move.Type} />
      </div>
      <dl className={styles.factGrid}>
        {(
          [
            ['Type', move.Type],
            ['Category', move.Category],
            ['Power', String(move.Power)],
            ['Accuracy', pool(move.Accuracy1, move.Accuracy2)],
            ['Damage', pool(move.Damage1, move.Damage2)],
            ['Target', move.Target],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className={styles.fact}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {move.Effect && (
        <Panel title="Effect">
          <p className={styles.text}>{move.Effect}</p>
        </Panel>
      )}
      {move.Description && <p className={styles.flavor}>{move.Description}</p>}
      <Panel title={`Learned by ${count} Pokémon`}>
        {count === 0 ? (
          <p className={styles.note}>No Pokémon learn this move.</p>
        ) : (
          RANKS.map((rank) => {
            const atRank = learners.filter((l) => l.rank === rank);
            if (atRank.length === 0) return null;
            return (
              <div key={rank} className={styles.rankGroup} role="group" aria-label={rank}>
                <span className={styles.rankTag}>{rank}</span>
                <ul className={styles.grid}>
                  {atRank.map((l) => {
                    const p = summaries.get(l.pokemonId);
                    return (
                      p && (
                        <li key={l.pokemonId}>
                          <PokemonCard pokemon={p} />
                        </li>
                      )
                    );
                  })}
                </ul>
              </div>
            );
          })
        )}
      </Panel>
    </article>
  );
}
