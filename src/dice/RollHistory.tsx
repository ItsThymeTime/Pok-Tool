import { isChanceTrigger, isSuccessFace } from '../game/dice';
import { describeRoll } from './describe';
import { useDice } from './DiceContext';
import { DiceFaces } from './DiceFaces';
import styles from './dice.module.css';

/** This session's rolls, newest first. Kept in memory only: a reload starts a new session. */
export function RollHistory() {
  const { history, clearHistory } = useDice();
  return (
    <section className={styles.history} aria-label="History">
      <header className={styles.historyHeader}>
        <h3 className={styles.historyTitle}>History</h3>
        {history.length > 0 && (
          <button type="button" className={styles.clear} onClick={clearHistory}>
            Clear history
          </button>
        )}
      </header>
      {history.length === 0 ? (
        <p className={styles.empty}>No rolls yet</p>
      ) : (
        <ol aria-label="Roll history" className={styles.historyList}>
          {history.map(({ id, roll, label }) => (
            <li key={id} className={styles.historyItem}>
              <span className={styles.historyLabel}>{label}</span>
              <DiceFaces
                faces={roll.faces}
                isHit={roll.kind === 'pool' ? isSuccessFace : isChanceTrigger}
              />
              <span className={styles.historyResult}>{describeRoll(roll)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
