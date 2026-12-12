import { useState } from 'react';
import { Panel } from '../dex/components/Panel';
import { TypeBadge } from '../dex/components/TypeBadge';
import dex from '../dex/dex.module.css';
import { rollDice } from '../game/dice';
import { defensiveProfile, type Matchup } from '../game/typeChart';
import { INITIATIVE_DICE, TYPE_EFFECT_DAMAGE } from '../rules';
import styles from './sheet.module.css';
import type { SheetView } from './useSheet';

/** "+2" or "−1" (a true minus sign). */
function signed(n: number): string {
  return n > 0 ? `+${n}` : `−${Math.abs(n)}`;
}

const MATCHUP_LABELS: Record<Matchup, string> = {
  extremely: `Extremely effective (${signed(TYPE_EFFECT_DAMAGE.extremely)})`,
  super: `Super effective (${signed(TYPE_EFFECT_DAMAGE.super)})`,
  notVery: `Not very effective (${signed(TYPE_EFFECT_DAMAGE.notVery)})`,
  mostlyIneffective: `Mostly ineffective (${signed(TYPE_EFFECT_DAMAGE.mostlyIneffective)})`,
  immune: 'No damage',
};

const MATCHUP_ORDER: Matchup[] = ['extremely', 'super', 'notVery', 'mostlyIneffective', 'immune'];

/** Initiative (with its roll), defenses, Evasion and Clash pools, and type matchups. */
export function BattleSection({ species, derived }: SheetView) {
  const [initiative, setInitiative] = useState<{ score: number; die: number } | null>(null);
  const profile = defensiveProfile([species.Type1, species.Type2]);
  const extra = derived.extraSkillDice;
  const rollInitiative = () =>
    setInitiative({
      score: derived.initiative,
      die: rollDice(INITIATIVE_DICE).reduce((a, b) => a + b, 0),
    });

  return (
    <Panel title="Battle">
      <div className={styles.initiative}>
        <span className={styles.number}>Initiative {derived.initiative}</span>
        <button type="button" className={dex.chip} onClick={rollInitiative}>
          Roll initiative
        </button>
      </div>
      {initiative && (
        <p role="status" className={styles.hint}>
          Initiative: {initiative.score} + {initiative.die} = {initiative.score + initiative.die}
        </p>
      )}
      <ul className={styles.numbers}>
        <li className={styles.number}>Defense {derived.defense}</li>
        <li className={styles.number}>Sp. Defense {derived.specialDefense}</li>
        {/* The same pools the Combat buttons roll, with Master/Champion's extra dice. */}
        <li className={styles.number}>Evasion pool {derived.evasionPool + extra}</li>
        <li className={styles.number}>Clash pool (physical) {derived.clashPhysicalPool + extra}</li>
        <li className={styles.number}>Clash pool (special) {derived.clashSpecialPool + extra}</li>
      </ul>
      <h3 className={styles.groupHead}>Weaknesses</h3>
      {MATCHUP_ORDER.filter((m) => profile[m].length > 0).map((m) => (
        <div key={m} role="group" aria-label={MATCHUP_LABELS[m]} className={styles.matchup}>
          <span className={styles.matchupLabel}>{MATCHUP_LABELS[m]}</span>
          <span>
            {profile[m].map((t) => (
              <TypeBadge key={t} type={t} />
            ))}
          </span>
        </div>
      ))}
    </Panel>
  );
}
