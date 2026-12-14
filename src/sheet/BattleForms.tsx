import { Suspense, use } from 'react';
import { loadItems, loadMoves, loadPokemon, loadPokemonIndex } from '../data/client';
import type { PokemonSummary } from '../data/types';
import dex from '../dex/dex.module.css';
import { byId } from '../dex/lookups';
import {
  formLock,
  spendMegaCharges,
  switchOff,
  switchOn,
  type BattleFormOption,
  type FormContext,
} from '../game/battleForms';
import { MEGA_CHARGE_COST } from '../rules';
import { useBattleFormOptions } from './battleFormOptions';
import { BATTLE_BOND_MESSAGE, lockText } from './battleFormText';
import { itemRefText } from './itemText';
import styles from './sheet.module.css';
import { displayName, type SheetView } from './useSheet';

function useFormContext(view: SheetView): FormContext {
  const items = use(loadItems());
  const { sheet, derived, trainer } = view;
  return {
    heldItemName: itemRefText(sheet.heldItem, items),
    moveIds: sheet.moves.map((m) => m.moveId),
    trainer,
    currentWill: derived.currentWill,
    battleBond: derived.battleBond,
    battleBondUsed: sheet.combat.battleBondUsed,
  };
}

interface SwitchProps {
  view: SheetView;
  option: BattleFormOption;
  summary: PokemonSummary;
  /** The button's label; the form's Dex name when absent. */
  label?: string;
  onDone(message: string): void;
}

/** One switch: turns the form on (a Mega also spends a Key Stone charge, in the same write). */
function FormSwitch({ view, option, summary, label, onDone }: SwitchProps) {
  const form = use(loadPokemon(summary.file));
  const moves = use(loadMoves());
  const lock = formLock(option, useFormContext(view));
  const name = displayName(view.sheet);
  const turnOn = () => {
    if (option.kind === 'mega') {
      view.updateWithTrainer((s, t) => {
        const paid = spendMegaCharges(t, MEGA_CHARGE_COST);
        return paid && !s.battleForm ? { sheet: switchOn(s, form, 'mega'), trainer: paid } : null;
      });
      onDone(`${name} Mega Evolved into ${form.Name}!`);
      return;
    }
    view.update((s) => switchOn(s, form, option.kind));
    const changed = `${name} changed into ${form.Name}!`;
    onDone(option.kind === 'battle-bond' ? `${BATTLE_BOND_MESSAGE} ${changed}` : changed);
  };
  const moveName = (id: string) => byId(moves).get(id)?.Name.trim() ?? id;
  return (
    <li>
      <button
        type="button"
        className={`${dex.chip} ${styles.action}`}
        disabled={lock !== null}
        onClick={turnOn}
      >
        {label ?? summary.name}
      </button>
      {lock && <span className={styles.hint}> {lockText(lock, moveName)}</span>}
    </li>
  );
}

/**
 * The Battle form row in the Combat panel: a switch per battle form, or the current form with
 * Switch off. Greninja's Battle Bond form is turned on by its Battle Bond button. Messages go
 * to the Combat panel's one notice, so an old one never outlives the form it was about.
 */
export function BattleForms({
  view,
  onNotice,
}: {
  view: SheetView;
  onNotice(message: string): void;
}) {
  const { sheet, update } = view;
  const index = use(loadPokemonIndex());
  const options = useBattleFormOptions(view);
  const summaries = new Map(index.map((s) => [s.id, s]));
  const shown = options.flatMap((option) => {
    const summary = summaries.get(option.formId);
    return summary ? [{ option, summary }] : [];
  });
  if (!sheet.battleForm && shown.length === 0) return null;

  return (
    <div role="group" aria-label="Battle form">
      <h3 className={styles.groupHead}>Battle form</h3>
      {sheet.battleForm ? (
        <div className={styles.pickList}>
          <span>In {sheet.speciesName}</span>
          <button
            type="button"
            className={dex.chip}
            onClick={() => {
              // The name it goes back to, not the form's.
              const name = displayName(switchOff(sheet));
              update(switchOff);
              onNotice(`${name} is back to normal.`);
            }}
          >
            Switch off
          </button>
        </div>
      ) : (
        <ul className={styles.formSwitches}>
          {shown.map(({ option, summary }) => (
            <Suspense key={option.formId} fallback={null}>
              <FormSwitch
                view={view}
                option={option}
                summary={summary}
                label={option.kind === 'battle-bond' ? 'Battle Bond' : undefined}
                onDone={onNotice}
              />
            </Suspense>
          ))}
        </ul>
      )}
    </div>
  );
}
