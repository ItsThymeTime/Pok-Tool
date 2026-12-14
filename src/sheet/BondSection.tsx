import { useId, useState } from 'react';
import { Panel } from '../dex/components/Panel';
import dex from '../dex/dex.module.css';
import { clampTrack, type PokemonSheet } from '../game/pokemonSheet';
import { BOND_TRAIT_MAX } from '../rules';
import { useSave } from '../save/SaveContext';
import { Stepper } from './Stepper';
import styles from './sheet.module.css';
import { displayName, type SheetView } from './useSheet';

type Dungeon = PokemonSheet['mysteryDungeon'];

/** A list of names with Remove buttons and an add field. */
function NameList({
  label,
  inputLabel,
  items,
  onChange,
}: {
  label: string;
  inputLabel: string;
  items: string[];
  onChange: (next: (items: string[]) => string[]) => void;
}) {
  const [draft, setDraft] = useState('');
  return (
    <div role="group" aria-label={label} className={styles.nameList}>
      <h3 className={styles.groupHead}>{label}</h3>
      {items.length > 0 && (
        <ul>
          {items.map((item, i) => (
            <li key={i}>
              <span>{item}</span>
              <button
                type="button"
                className={dex.chip}
                aria-label={`Remove ${item}`}
                onClick={() => onChange((list) => list.filter((_, j) => j !== i))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className={styles.addRow}
        onSubmit={(e) => {
          e.preventDefault();
          const name = draft.trim();
          if (name === '') return;
          onChange((list) => [...list, name]);
          setDraft('');
        }}
      >
        <input
          className={styles.input}
          aria-label={inputLabel}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" className={dex.chip}>
          Add
        </button>
      </form>
    </div>
  );
}

/** A whole-number input for Training Points: blank or invalid text changes nothing; never below 0. */
function TrainingPoints({
  sheet,
  species,
  update,
}: Pick<SheetView, 'sheet' | 'species' | 'update'>) {
  const { options } = useSave().data;
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div className={styles.fieldRow}>
      <label htmlFor={id}>Training Points</label>
      <input
        id={id}
        type="number"
        min={0}
        step={1}
        className={`${styles.input} ${styles.short}`}
        value={draft ?? sheet.trainingPoints}
        onChange={(e) => {
          const text = e.target.value;
          setDraft(text);
          const n = Math.trunc(Number(text));
          if (text.trim() === '' || !Number.isFinite(n)) return;
          update((s) => clampTrack(s, 'trainingPoints', n, species, options.defense));
        }}
        onBlur={() => setDraft(null)}
      />
    </div>
  );
}

/** Happiness, Loyalty, Battle Bond, Training Points, accessories, notes and Mystery Dungeon. */
function bondText(level: number, bond: SheetView['bond'], holderName: string | null): string {
  if (level === 0) return 'Battle Bond level: None yet';
  if (bond.cappedBy && holderName !== null) {
    return `Battle Bond level ${level} (capped: ${holderName} holds level ${level + 1})`;
  }
  return bond.inBox ? `Battle Bond level ${level} (in the box)` : `Battle Bond level ${level}`;
}

export function BondSection({ sheet, species, derived, update, bond }: SheetView) {
  const { options, pokemon } = useSave().data;
  const holder = pokemon.find((p) => p.uid === bond.cappedBy);
  const notesId = useId();
  const instinctId = useId();
  const logicId = useId();
  const trait = (field: 'happiness' | 'loyalty') => (delta: 1 | -1) =>
    update((s) => clampTrack(s, field, s[field] + delta, species, options.defense));
  const dungeon = (change: (md: Dungeon) => Partial<Dungeon>) =>
    update((s) => ({ ...s, mysteryDungeon: { ...s.mysteryDungeon, ...change(s.mysteryDungeon) } }));

  return (
    <Panel title="Bond and training">
      <Stepper
        label="Happiness"
        value={`${sheet.happiness} / ${BOND_TRAIT_MAX}`}
        onStep={trait('happiness')}
      />
      <Stepper
        label="Loyalty"
        value={`${sheet.loyalty} / ${BOND_TRAIT_MAX}`}
        onStep={trait('loyalty')}
      />
      <p className={styles.number}>
        {bondText(derived.battleBond, bond, holder ? displayName(holder) : null)}
      </p>
      <TrainingPoints sheet={sheet} species={species} update={update} />
      <NameList
        label="Accessories & Ribbons"
        inputLabel="New accessory or ribbon"
        items={sheet.accessories}
        onChange={(change) => update((s) => ({ ...s, accessories: change(s.accessories) }))}
      />
      <label htmlFor={notesId} className={styles.groupHead}>
        Notes
      </label>
      <textarea
        id={notesId}
        className={styles.notes}
        value={sheet.notes}
        onChange={(e) => {
          const notes = e.target.value;
          update((s) => ({ ...s, notes }));
        }}
      />
      <details className={styles.dungeon}>
        <summary>Mystery Dungeon</summary>
        <NameList
          label="Bag slots"
          inputLabel="New bag item"
          items={sheet.mysteryDungeon.bagSlots}
          onChange={(change) => dungeon((md) => ({ bagSlots: change(md.bagSlots) }))}
        />
        <div className={styles.fieldRow}>
          <label htmlFor={instinctId}>Instinct ability</label>
          <input
            id={instinctId}
            className={styles.input}
            value={sheet.mysteryDungeon.instinctAbility}
            onChange={(e) => {
              const instinctAbility = e.target.value;
              dungeon(() => ({ instinctAbility }));
            }}
          />
        </div>
        <div className={styles.fieldRow}>
          <label htmlFor={logicId}>Logic ability</label>
          <input
            id={logicId}
            className={styles.input}
            value={sheet.mysteryDungeon.logicAbility}
            onChange={(e) => {
              const logicAbility = e.target.value;
              dungeon(() => ({ logicAbility }));
            }}
          />
        </div>
      </details>
    </Panel>
  );
}
