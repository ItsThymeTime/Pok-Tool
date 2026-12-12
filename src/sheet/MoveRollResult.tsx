import { DiceFaces } from '../dice/DiceFaces';
import { isSuccessFace } from '../game/dice';
import type { MoveRoll } from '../game/moveRoll';
import { CRITICAL_BONUS_DICE } from '../rules';
import { lowAccuracyText, NEVER_MISS_TAG } from './moveTagText';
import styles from './sheet.module.css';

const successes = (n: number) => `${n} ${n === 1 ? 'success' : 'successes'}`;

/**
 * "Hit! 3 successes (needed 2)." or "Missed: 1 success (needed 2, −1 Low Accuracy).",
 * counting the successes left after Low Accuracy.
 */
function accuracyLine(roll: MoveRoll): string {
  const low = roll.tags.lowAccuracy > 0 ? `, ${lowAccuracyText(roll.tags.lowAccuracy)}` : '';
  const counted = `${successes(roll.accuracy.successes)} (needed ${roll.required}${low}).`;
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
          {roll.tags.ignoreDefenses && (
            <p className={styles.hint}>
              Ignore Defenses: the foe&apos;s Def/Sp. Def isn&apos;t subtracted.
            </p>
          )}
        </>
      )}
      {handDamage && <p className={styles.hint}>Roll the damage by hand.</p>}
      {roll.tags.neverMiss && <p className={styles.hint}>Reminder: {NEVER_MISS_TAG}.</p>}
    </div>
  );
}
