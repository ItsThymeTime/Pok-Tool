import { useId, useState } from 'react';
import { isChanceTrigger, rollDice, scoreChance, type ChanceRoll } from '../game/dice';
import { describeRoll } from './describe';
import { useDice } from './DiceContext';
import { DiceFaces } from './DiceFaces';
import styles from './dice.module.css';
import { DEFAULT_CHANCE_DICE, MAX_DICE, QUICK_CHANCE_DICE } from './limits';

/** Rolls Chance Dice: the effect happens if any die shows a 6. */
export function ChanceRoller() {
  const { record } = useDice();
  const id = useId();
  const [countText, setCountText] = useState(String(DEFAULT_CHANCE_DICE));
  const [last, setLast] = useState<ChanceRoll | null>(null);
  // Counts rolls, so each new roll remounts the dice and replays their tumble.
  const [rollCount, setRollCount] = useState(0);

  const count = Number(countText);
  const valid = Number.isInteger(count) && count >= 1 && count <= MAX_DICE;

  const roll = () => {
    const result = scoreChance(rollDice(count));
    record(result, `${count} chance dice`);
    setLast(result);
    setRollCount((n) => n + 1);
  };

  return (
    <div className={styles.roller}>
      <div className={styles.chips} role="group" aria-label="Quick chance dice">
        {QUICK_CHANCE_DICE.map((n) => (
          <button
            key={n}
            type="button"
            className={styles.chip}
            aria-pressed={valid && count === n}
            onClick={() => setCountText(String(n))}
          >
            {n}
          </button>
        ))}
      </div>
      <div className={styles.fields}>
        <label htmlFor={id}>Number of chance dice</label>
        <input
          id={id}
          type="number"
          min={1}
          max={MAX_DICE}
          value={countText}
          onChange={(e) => setCountText(e.target.value)}
        />
      </div>
      <button type="button" className={styles.roll} disabled={!valid} onClick={roll}>
        Roll
      </button>
      {/* Read out whole, and remounted per roll, so a repeat of the same result is announced. */}
      <div role="status" aria-atomic="true" className={styles.result}>
        {last && (
          <div key={rollCount} className={styles.resultBody}>
            <DiceFaces faces={last.faces} isHit={isChanceTrigger} animate />
            <p className={styles.count} data-triggered={last.triggered || undefined}>
              {describeRoll(last)}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
