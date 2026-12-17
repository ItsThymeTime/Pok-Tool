import { Suspense, startTransition, use, useId, useState } from 'react';
import { loadEvolutions, loadItems, loadPokemon, loadPokemonIndex } from '../data/client';
import type { PokemonSummary } from '../data/types';
import dex from '../dex/dex.module.css';
import {
  affordable,
  changeForm,
  checkEvolution,
  evolutionOptions,
  evolve,
  findStone,
  formAbility,
  formOptions,
  speedCost,
  takeStone,
  type EvolutionCheck,
  type EvolutionOption,
} from '../game/evolution';
import { speciesAbilities } from '../game/pokemonSheet';
import { EVOLUTION_COST_BY_SPEED, type EvolutionSpeed } from '../rules';
import styles from './sheet.module.css';
import type { SheetView } from './useSheet';

const SPEEDS = Object.keys(EVOLUTION_COST_BY_SPEED) as EvolutionSpeed[];

/** One thing the panel can change the Pokémon into. */
interface Choice {
  summary: PokemonSummary;
  /** Evolutions only. */
  option?: EvolutionOption;
  /** Evolutions only: what's missing, and where the stone is. */
  check?: EvolutionCheck;
}

type Mode = 'Evolve' | 'Change Form';

interface PanelProps {
  mode: Mode;
  view: SheetView;
  choices: Choice[];
  /** Dataset item names by `_id`, to find stones in the pockets. */
  itemNames: ReadonlyMap<string, string>;
  onDone(message: string | null): void;
}

/** The confirm panel: pick the target, then its speed and ability when they're needed. */
function ChangePanel({ mode, view, choices, itemNames, onDone }: PanelProps) {
  const { sheet, species, update, updateWithTrainer } = view;
  const [targetId, setTargetId] = useState(
    (choices.find((c) => !c.check?.locked) ?? choices[0]).summary.id,
  );
  const [speed, setSpeed] = useState<EvolutionSpeed | ''>('');
  const [picked, setPicked] = useState('');
  const ids = { speed: useId(), ability: useId() };
  const choice = choices.find((c) => c.summary.id === targetId) ?? choices[0];
  const option = choice.option;
  const target = use(loadPokemon(choice.summary.file));

  const pickSpeed = option?.cost.kind === 'pick-speed';
  const chosenSpeed = speed || SPEEDS.find((s) => speedCost(s) <= sheet.trainingPoints) || '';
  const cost = !option
    ? 0
    : option.cost.kind === 'fixed'
      ? option.cost.points
      : chosenSpeed
        ? speedCost(chosenSpeed)
        : 0;

  const abilities = speciesAbilities(target);
  // Change Form brings back a remembered form's ability; Evolve keeps the current one.
  const kept =
    mode === 'Change Form'
      ? formAbility(sheet, target)
      : abilities.includes(sheet.ability)
        ? sheet.ability
        : null;
  const needsAbility = kept === null;
  // A pick made for another target doesn't count once the target changes.
  const ability = kept ?? (abilities.includes(picked) ? picked : '');
  const canConfirm =
    (!needsAbility || ability !== '') && cost <= sheet.trainingPoints && !choice.check?.locked;

  const confirm = () => {
    if (mode === 'Change Form') {
      update((s) => changeForm(s, target, ability));
      onDone(`${species.Name} changed form to ${target.Name}.`);
      return;
    }
    const stone = option?.stone ?? null;
    // The stone is looked up again in the trainer being saved: if it's gone, nothing is written.
    updateWithTrainer((s, trainer) => {
      if (!stone) return { sheet: evolve(s, target, ability, cost) };
      const source = findStone(trainer, stone, itemNames);
      if (!trainer || !source) return null;
      return { sheet: evolve(s, target, ability, cost), trainer: takeStone(trainer, source) };
    });
    onDone(`${species.Name} evolved into ${target.Name}!${stone ? ` Used 1 ${stone}.` : ''}`);
  };

  return (
    <section role="dialog" aria-label={mode} className={styles.changePanel}>
      {choices.length > 1 ? (
        <div role="radiogroup" aria-label={`${mode} into`}>
          {choices.map((c) => (
            <label key={c.summary.id} className={styles.choice}>
              <input
                type="radio"
                name={`${mode}-target`}
                disabled={c.check?.locked}
                checked={c.summary.id === choice.summary.id}
                onChange={() => startTransition(() => setTargetId(c.summary.id))}
              />{' '}
              {c.summary.name}
              {c.check?.text && <span className={styles.hint}> ⚠ {c.check.text}</span>}
            </label>
          ))}
        </div>
      ) : (
        choice.check?.text && <p className={styles.hint}>⚠ {choice.check.text}</p>
      )}

      {pickSpeed && (
        <div className={styles.fields}>
          <label htmlFor={ids.speed}>Speed</label>
          <select
            id={ids.speed}
            className={dex.chip}
            value={chosenSpeed}
            onChange={(e) => setSpeed(e.target.value as EvolutionSpeed)}
          >
            {SPEEDS.map((s) => (
              <option key={s} value={s} disabled={speedCost(s) > sheet.trainingPoints}>
                {s} {speedCost(s)}
              </option>
            ))}
          </select>
        </div>
      )}

      {needsAbility && (
        <div className={styles.fields}>
          <label htmlFor={ids.ability}>Ability</label>
          <select
            id={ids.ability}
            className={dex.chip}
            value={ability}
            onChange={(e) => setPicked(e.target.value)}
          >
            <option value="">Choose an ability</option>
            {abilities.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
      )}

      <p>
        {mode === 'Evolve'
          ? `Evolve into ${target.Name}? This spends ${cost} Training Points (you have ${sheet.trainingPoints})${option?.stone ? ` and uses 1 ${option.stone}` : ''}.`
          : `Change to ${target.Name}? This costs nothing.`}
      </p>
      <div className={styles.actions}>
        <button type="button" className={dex.chip} disabled={!canConfirm} onClick={confirm}>
          Confirm
        </button>
        <button type="button" className={dex.chip} onClick={() => onDone(null)}>
          Cancel
        </button>
      </div>
    </section>
  );
}

/** The Evolve and Change Form buttons and their confirm panel. */
export function SpeciesChange(view: SheetView) {
  const { sheet, species } = view;
  const index = use(loadPokemonIndex());
  const { families } = use(loadEvolutions());
  const items = use(loadItems());
  const itemNames = new Map(items.map((i) => [i._id, i.Name]));
  const [open, setOpen] = useState<Mode | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const family = families.find((f) => f.id === species.familyId);
  // Evolving spends Training Points and the trainer's stones, so a generated Pokémon can't.
  const evolutions: Choice[] = (view.saved ? evolutionOptions(species._id, family) : [])
    .filter((o) => affordable(o, sheet.trainingPoints))
    .flatMap((option) => {
      const summary = index.find((s) => s.id === option.targetId);
      const check = checkEvolution(option, sheet, view.trainer, itemNames);
      return summary ? [{ summary, option, check }] : [];
    });
  const forms: Choice[] = formOptions(species._id).flatMap((id) => {
    const summary = index.find((s) => s.id === id);
    return summary ? [{ summary }] : [];
  });

  const requirements = evolutions.filter((c) => c.check?.text);
  // A battle form is undone with Switch off, not evolved or changed (design 2026-12-13).
  if (sheet.battleForm) return null;
  const shown = open === 'Evolve' ? evolutions : forms;
  const done = (message: string | null) => {
    setOpen(null);
    if (message) setNotice(message);
  };

  return (
    <div>
      <div className={styles.actions}>
        {evolutions.length > 0 && (
          <button type="button" className={dex.chip} onClick={() => setOpen('Evolve')}>
            Evolve
          </button>
        )}
        {forms.length > 0 && (
          <button type="button" className={dex.chip} onClick={() => setOpen('Change Form')}>
            Change Form
          </button>
        )}
      </div>
      {/* Happiness, Loyalty and stones lock an evolution (Colton, 2026-12-14); the rest are reminders. */}
      {requirements.length > 0 && (
        <ul aria-label="Evolution requirements" className={styles.requirements}>
          {requirements.map((c) => (
            <li key={c.summary.id} className={styles.hint}>
              ⚠ {c.summary.name}: {c.check!.text}
            </li>
          ))}
        </ul>
      )}
      {open && shown.length > 0 && (
        <Suspense fallback={null}>
          <ChangePanel
            key={open}
            mode={open}
            view={view}
            choices={shown}
            itemNames={itemNames}
            onDone={done}
          />
        </Suspense>
      )}
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}
