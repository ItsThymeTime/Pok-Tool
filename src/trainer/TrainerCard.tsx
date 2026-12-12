import { Link, useNavigate } from 'react-router';
import { Panel } from '../dex/components/Panel';
import dex from '../dex/dex.module.css';
import { trainerHref } from '../dex/links';
import { useSave } from '../save/SaveContext';
import { TeamList } from './TeamList';
import styles from './trainer.module.css';
import { trainerName, useTrainer } from './useTrainer';

/** "No trainer yet", with a button that creates one and opens its sheet. */
export function NoTrainer() {
  const { createTrainer } = useSave();
  const navigate = useNavigate();
  return (
    <Panel title="Trainer">
      <p>No trainer yet</p>
      <button
        type="button"
        className={dex.chip}
        onClick={() => {
          createTrainer();
          navigate(trainerHref);
        }}
      >
        Create trainer
      </button>
    </Panel>
  );
}

/** The compact trainer card at the top of the Box screen. */
export function TrainerCard() {
  const view = useTrainer();
  if (!view) return <NoTrainer />;
  const { trainer, derived } = view;
  return (
    <Panel title="Trainer">
      <div className={styles.card}>
        {trainer.picture && (
          <img className={styles.cardImage} src={trainer.picture} alt={trainerName(trainer)} />
        )}
        <div className={styles.cardText}>
          <span className={styles.cardName}>{trainerName(trainer)}</span>
          <span>
            {trainer.rank} · {trainer.age}
          </span>
          <span className={styles.cardStats}>
            <span>
              HP {derived.currentHp}/{derived.maxHp}
            </span>
            <span>
              Will {derived.currentWill}/{derived.maxWill}
            </span>
            <span>₽ {trainer.money.toLocaleString('en-US')}</span>
          </span>
        </div>
      </div>
      <TeamList compact />
      <Link to={trainerHref} className={dex.chip}>
        Open trainer sheet
      </Link>
    </Panel>
  );
}
