import { useId, useState } from 'react';
import { Panel } from '../dex/components/Panel';
import dex from '../dex/dex.module.css';
import { useDice } from '../dice/DiceContext';
import {
  canUse,
  requiredSuccesses,
  // Not a React hook: renamed so the hooks lint doesn't read it as one.
  useAction as takeAction,
  type ActionKey,
} from '../game/combat';
import {
  newBattleForm,
  newRoundForm,
  spendMegaCharges,
  stayMega,
  switchOff,
} from '../game/battleForms';
import { rollMove, type MoveRoll } from '../game/moveRoll';
import { BATTLE_BOND_HEAL_LEVEL, MAX_ACTIONS_PER_ROUND, STAY_MEGA_CHARGE_COST } from '../rules';
import { useKnownMoves, type KnownMoveView } from './knownMoves';
import { BattleForms } from './BattleForms';
import { useBattleFormOptions } from './battleFormOptions';
import { BATTLE_BOND_MESSAGE } from './battleFormText';
import { MoveRollResult } from './MoveRollResult';
import styles from './sheet.module.css';
import { displayName, type SheetView } from './useSheet';

interface LastRoll {
  /** Counts rolls, so each one remounts the dice and replays their tumble. */
  id: number;
  move: string;
  roll: MoveRoll;
  handDamage: boolean;
}

/** The action counter, Use buttons, foe defense, the last move roll, New round/battle, Battle Bond. */
export function CombatPanel(view: SheetView) {
  const { sheet, derived, update, updateWithTrainer } = view;
  const dice = useDice();
  const { known } = useKnownMoves(view);
  // Greninja's Battle Bond turns it into its Battle Bond form: that button is in the form row.
  const transforms = useBattleFormOptions(view).some((o) => o.kind === 'battle-bond');
  const foeId = useId();
  const [foeText, setFoeText] = useState('0');
  const [last, setLast] = useState<LastRoll | null>(null);
  const [bonded, setBonded] = useState(false);
  const [formNotice, setFormNotice] = useState<string | null>(null);
  // The name it goes back to when a battle form ends.
  const baseName = displayName(switchOff(sheet));
  const name = displayName(sheet);
  const combat = sheet.combat;
  const foeDefense = Math.max(0, Math.trunc(Number(foeText)) || 0);

  /** Spends the action; returns the successes it needs, or null when it can't be used. */
  const take = (key: ActionKey): number | null => {
    if (!canUse(combat, key)) return null;
    update((s) => (canUse(s.combat, key) ? { ...s, combat: takeAction(s.combat, key) } : s));
    return requiredSuccesses(combat);
  };

  const rollKnownMove = ({ known: km, move, pools }: KnownMoveView) => {
    if (!move || !pools) return;
    const required = take(`move:${km.moveId}`);
    if (required === null) return;
    const moveName = move.Name.trim();
    const accuracyLabel = `${name}: ${moveName} accuracy`;
    if (pools.accuracy === null) {
      // Can't be worked out here: the player sets the pool in the drawer.
      dice.open({ pool: 0, required, label: accuracyLabel });
      return;
    }
    const roll = rollMove(pools, required, foeDefense);
    dice.record(roll.accuracy, accuracyLabel);
    if (roll.damage) dice.record(roll.damage, `${name}: ${moveName} damage`);
    setLast((prev) => ({
      id: (prev?.id ?? 0) + 1,
      move: moveName,
      roll,
      handDamage:
        roll.hit && roll.damage === null && pools.damageSource !== null && !pools.isSupport,
    }));
  };

  /** Evasion and Clash match the attacker's roll, so they need no set successes (p.58). */
  const defend = (key: ActionKey, pool: number, label: string) => {
    if (take(key) === null) return;
    dice.open({ pool: pool + derived.extraSkillDice, label: `${name} · ${label}` });
  };

  const battleBond = () => {
    update((s) =>
      s.combat.battleBondUsed
        ? s
        : {
            ...s,
            damage: 0,
            lethalDamage: 0,
            willSpent: 0,
            statuses: [],
            combat: { ...s.combat, battleBondUsed: true },
          },
    );
    setBonded(true);
  };

  const actionButton = (key: ActionKey, label: string, onClick: () => void) => (
    <button
      key={key}
      type="button"
      className={`${dex.chip} ${styles.action}`}
      disabled={!canUse(combat, key)}
      onClick={onClick}
    >
      {label}
    </button>
  );

  return (
    <Panel title="Combat">
      <p className={styles.number}>
        Actions: {combat.actionsUsed} / {MAX_ACTIONS_PER_ROUND}
      </p>
      <div className={styles.fieldRow}>
        <label htmlFor={foeId}>Foe&apos;s Def/Sp. Def</label>
        <input
          id={foeId}
          type="number"
          min={0}
          step={1}
          className={`${styles.input} ${styles.short}`}
          value={foeText}
          onChange={(e) => setFoeText(e.target.value)}
        />
      </div>
      {known.some((k) => k.move) && (
        <div role="group" aria-label="Use a move" className={styles.pickList}>
          {known.map((k) =>
            k.move
              ? actionButton(`move:${k.known.moveId}`, `Use ${k.move.Name.trim()}`, () =>
                  rollKnownMove(k),
                )
              : null,
          )}
        </div>
      )}
      <div role="group" aria-label="Defend" className={styles.pickList}>
        {actionButton('evasion', 'Evasion', () =>
          defend('evasion', derived.evasionPool, 'Dexterity + Evasion'),
        )}
        {/* Both Clash buttons share one action. */}
        <button
          type="button"
          className={`${dex.chip} ${styles.action}`}
          disabled={!canUse(combat, 'clash')}
          onClick={() => defend('clash', derived.clashPhysicalPool, 'Strength + Clash')}
        >
          Clash (physical)
        </button>
        <button
          type="button"
          className={`${dex.chip} ${styles.action}`}
          disabled={!canUse(combat, 'clash')}
          onClick={() => defend('clash', derived.clashSpecialPool, 'Special + Clash')}
        >
          Clash (special)
        </button>
      </div>
      <div role="status" aria-label="Last roll" aria-atomic="true">
        {last && (
          <MoveRollResult
            key={last.id}
            move={last.move}
            roll={last.roll}
            handDamage={last.handDamage}
          />
        )}
      </div>
      {/* A battle form needs the trainer's Key Stone, so a generated Pokémon has none. */}
      {view.saved && <BattleForms view={view} onNotice={setFormNotice} />}
      <div className={styles.pickList}>
        <button
          type="button"
          className={`${dex.chip} ${styles.action}`}
          // Answer Stay Mega first, or the Mega would get a round without paying.
          disabled={sheet.battleForm?.stayPending === true}
          onClick={() => {
            const outOfCharges =
              sheet.battleForm?.kind === 'mega' &&
              spendMegaCharges(view.trainer, STAY_MEGA_CHARGE_COST) === null;
            setFormNotice(
              outOfCharges ? `Out of Mega charges: ${baseName} is back to normal.` : null,
            );
            updateWithTrainer((s, t) => ({ sheet: newRoundForm(s, t).sheet }));
          }}
        >
          New round
        </button>
        <button
          type="button"
          className={dex.chip}
          onClick={() => {
            const { ended } = newBattleForm(sheet);
            update((s) => newBattleForm(s).sheet);
            setBonded(false);
            setFormNotice(ended ? `${baseName} is back to normal.` : null);
          }}
        >
          New battle
        </button>
        {!transforms && derived.battleBond >= BATTLE_BOND_HEAL_LEVEL && (
          <button
            type="button"
            className={`${dex.chip} ${styles.action}`}
            disabled={combat.battleBondUsed}
            onClick={battleBond}
          >
            Battle Bond
          </button>
        )}
      </div>
      {sheet.battleForm?.stayPending && (
        <div role="group" aria-label="Stay Mega?" className={styles.pickList}>
          <span>{`Spend ${STAY_MEGA_CHARGE_COST} Mega charge to stay Mega?`}</span>
          <button
            type="button"
            className={dex.chip}
            onClick={() => updateWithTrainer((s, t) => stayMega(s, t))}
          >
            Yes
          </button>
          <button
            type="button"
            className={dex.chip}
            onClick={() => {
              update(switchOff);
              setFormNotice(`${baseName} is back to normal.`);
            }}
          >
            No
          </button>
        </div>
      )}
      {formNotice && <p role="status">{formNotice}</p>}
      {bonded && combat.battleBondUsed && (
        <p role="status" className={styles.number}>
          {BATTLE_BOND_MESSAGE}
        </p>
      )}
    </Panel>
  );
}
