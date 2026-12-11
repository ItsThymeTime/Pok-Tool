import { useId, useState } from 'react';
import { isSuccessFace, rollDice, scorePool, type PoolRoll } from '../game/dice';
import { describeOutcome, describeSuccesses } from './describe';
import { useDice, type RollPreset } from './DiceContext';
import { DiceFaces } from './DiceFaces';
import styles from './dice.module.css';
import { DEFAULT_POOL, MAX_ACCURACY_PENALTY, MAX_DICE, MAX_REQUIRED, QUICK_POOLS } from './limits';

/** 1…n, for the dropdowns. */
const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

/** Rolls a success pool: dice, an optional requirement and an accuracy penalty. */
export function PoolRoller({ preset }: { preset: RollPreset | null }) {
  const { record } = useDice();
  const ids = { dice: useId(), need: useId(), penalty: useId() };
  const [poolText, setPoolText] = useState(String(preset?.pool ?? DEFAULT_POOL));
  const [required, setRequired] = useState(preset?.required ?? 0);
  const [penalty, setPenalty] = useState(0);
  // A preset names the roll until the pool or requirement is changed by hand.
  const [label, setLabel] = useState(preset?.label ?? null);
  const [last, setLast] = useState<PoolRoll | null>(null);
  // Counts rolls, so each new roll remounts the dice and replays their tumble.
  const [rollCount, setRollCount] = useState(0);

  const pool = Number(poolText);
  const valid = Number.isInteger(pool) && pool >= 1 && pool <= MAX_DICE;

  const setPool = (text: string) => {
    setPoolText(text);
    setLabel(null);
  };

  const roll = () => {
    const result = scorePool(rollDice(pool), { required, removeSuccesses: penalty });
    const parts = [label, `${pool} dice`, required ? `need ${required}` : null];
    if (penalty) parts.push(`−${penalty} acc.`);
    record(result, parts.filter(Boolean).join(' · '));
    setLast(result);
    setRollCount((n) => n + 1);
  };

  const outcome = last && describeOutcome(last);
  return (
    <div className={styles.roller}>
      {label && <p className={styles.presetLabel}>{label}</p>}
      <div className={styles.chips} role="group" aria-label="Quick pools">
        {QUICK_POOLS.map((n) => (
          <button
            key={n}
            type="button"
            className={styles.chip}
            aria-pressed={valid && pool === n}
            onClick={() => setPool(String(n))}
          >
            {n}
          </button>
        ))}
      </div>
      <div className={styles.fields}>
        <label htmlFor={ids.dice}>Number of dice</label>
        <input
          id={ids.dice}
          type="number"
          min={1}
          max={MAX_DICE}
          value={poolText}
          onChange={(e) => setPool(e.target.value)}
        />
        <label htmlFor={ids.need}>Successes needed</label>
        <select
          id={ids.need}
          value={required}
          onChange={(e) => {
            setRequired(Number(e.target.value));
            setLabel(null);
          }}
        >
          <option value={0}>None</option>
          {upTo(MAX_REQUIRED).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <label htmlFor={ids.penalty}>Accuracy penalty</label>
        <select
          id={ids.penalty}
          value={penalty}
          onChange={(e) => setPenalty(Number(e.target.value))}
        >
          <option value={0}>None</option>
          {upTo(MAX_ACCURACY_PENALTY).map((n) => (
            <option key={n} value={n}>
              −{n}
            </option>
          ))}
        </select>
      </div>
      <button type="button" className={styles.roll} disabled={!valid} onClick={roll}>
        Roll
      </button>
      {/* Read out whole, and remounted per roll, so a repeat of the same result is announced. */}
      <div role="status" aria-atomic="true" className={styles.result}>
        {last && (
          <div key={rollCount} className={styles.resultBody}>
            <DiceFaces faces={last.faces} isHit={isSuccessFace} animate />
            <p className={styles.count}>{describeSuccesses(last)}</p>
            {outcome && (
              <p className={styles.outcome} data-outcome={last.outcome}>
                {outcome}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
