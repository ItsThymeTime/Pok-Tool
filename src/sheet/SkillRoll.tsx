import { useState } from 'react';
import dex from '../dex/dex.module.css';
import { useDice } from '../dice/DiceContext';
import styles from './sheet.module.css';

export interface RollGroup {
  label: string;
  scores: Record<string, number>;
}

/**
 * A skill's Roll button, with a select for the attribute to add. Opens the dice drawer
 * with attribute + skill + any extra skill dice.
 */
export function SkillRoll({
  who,
  skill,
  value,
  extraDice,
  initial,
  groups,
}: {
  who: string;
  skill: string;
  value: number;
  extraDice: number;
  initial: string;
  groups: RollGroup[];
}) {
  const dice = useDice();
  const [attribute, setAttribute] = useState(initial);
  const score = groups.find((g) => attribute in g.scores)?.scores[attribute] ?? 0;
  return (
    <span className={styles.roll}>
      <select
        className={dex.chip}
        aria-label={`Attribute for ${skill}`}
        value={attribute}
        onChange={(e) => setAttribute(e.target.value)}
      >
        {groups.map((g) => (
          <optgroup key={g.label} label={g.label}>
            {Object.keys(g.scores).map((a) => (
              <option key={a}>{a}</option>
            ))}
          </optgroup>
        ))}
      </select>
      <button
        type="button"
        className={dex.chip}
        aria-label={`Roll ${skill}`}
        onClick={() =>
          dice.open({
            pool: score + value + extraDice,
            label: `${who} · ${attribute} + ${skill}`,
          })
        }
      >
        Roll
      </button>
    </span>
  );
}
