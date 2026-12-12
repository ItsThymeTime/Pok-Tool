import { DiceFaces } from '../dice/DiceFaces';
import { isSuccessFace } from '../game/dice';
import type { MoveRoll } from '../game/moveRoll';
import { CRITICAL_BONUS_DICE } from '../rules';
import styles from './sheet.module.css';

const successes = (n: number) => `${n} ${n === 1 ? 'success' : 'successes'}`;

/** "Hit! 3 successes (needed 2)." or "Missed: 1 success (needed 2)." */
function accuracyLine(roll: MoveRoll): string {
  const counted = `${successes(roll.accuracy.successes)} (needed ${roll.required}).`;
  return roll.hit ? `Hit! ${counted}` : `Missed: ${counted}`;
}

/** One move roll: the accuracy dice and outcome, a crit, and the damage dealt. */
export function MoveRollResult({
  move,
  roll,
  handDamage,
}: {
  move: string;
  roll: MoveRoll;
  /** It hit, but the damage pool can't be worked out here. */
  handDamage: boolean;
}) {
  return (
    <div className={styles.rollResult}>
      <h3 className={styles.groupHead}>{move}</h3>
      <div role="group" aria-label="Accuracy dice">
        <DiceFaces faces={roll.accuracy.faces} isHit={isSuccessFace} animate />
      </div>
      <p className={styles.number}>{accuracyLine(roll)}</p>
      {roll.critical && (
        <p className={styles.number}>Critical hit! +{CRITICAL_BONUS_DICE} damage dice.</p>
      )}
      {roll.damage && (
        <>
          <div role="group" aria-label="Damage dice">
            <DiceFaces faces={roll.damage.faces} isHit={isSuccessFace} animate />
          </div>
          <p className={styles.number}>Damage: {roll.damageDealt} (before type effects)</p>
        </>
      )}
      {handDamage && <p className={styles.hint}>Roll the damage by hand.</p>}
    </div>
  );
}
