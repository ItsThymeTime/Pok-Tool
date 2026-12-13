import { Panel } from '../dex/components/Panel';
import dex from '../dex/dex.module.css';
import { rechargeKeyStone, stepKeyStone, type TrainerSheet } from '../game/trainerSheet';
import { KEY_STONE_CHARGES } from '../rules';
import { AddRow } from '../sheet/AddRow';
import { Stepper } from '../sheet/Stepper';
import sheet from '../sheet/sheet.module.css';
import { applyChange, type TrainerView } from './useTrainer';

/** A trainer's list of names (badges or key items), with add and remove. */
function NameList({
  trainer,
  update,
  field,
  title,
  noun,
}: Pick<TrainerView, 'trainer' | 'update'> & {
  field: 'badges' | 'keyItems';
  title: string;
  noun: string;
}) {
  const set = (t: TrainerSheet, names: string[]) => ({ ...t, [field]: names });
  return (
    <div role="group" aria-label={title} className={sheet.nameList}>
      <h3 className={sheet.groupHead}>{title}</h3>
      {trainer[field].length > 0 && (
        <ul>
          {trainer[field].map((name, i) => (
            <li key={i}>
              <span>{name}</span>
              <button
                type="button"
                className={dex.chip}
                aria-label={`Remove ${name}`}
                onClick={() =>
                  update((t) =>
                    set(
                      t,
                      t[field].filter((_, j) => j !== i),
                    ),
                  )
                }
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <AddRow
        label={`New ${noun}`}
        placeholder={noun[0].toUpperCase() + noun.slice(1)}
        button={`Add ${noun}`}
        onAdd={(name) => update((t) => set(t, [...t[field], name]))}
      />
    </div>
  );
}

/** The Gym Badge Case, key items (a bike, a fishing rod…) and the Key Stone. */
export function BadgesSection({ trainer, update }: TrainerView) {
  const { keyStone } = trainer;
  const apply = applyChange({ trainer, update });
  return (
    <Panel title="Badges and Key Items">
      <NameList
        trainer={trainer}
        update={update}
        field="badges"
        title="Gym Badge Case"
        noun="badge"
      />
      <NameList
        trainer={trainer}
        update={update}
        field="keyItems"
        title="Key Items"
        noun="key item"
      />

      <h3 className={sheet.groupHead}>Key Stone</h3>
      <label>
        <input
          type="checkbox"
          checked={keyStone.owned}
          onChange={(e) => {
            const owned = e.target.checked;
            update((t) => ({ ...t, keyStone: { ...t.keyStone, owned } }));
          }}
        />{' '}
        Has a Key Stone
      </label>
      {keyStone.owned && (
        <div className={sheet.skillRow}>
          <Stepper
            label="Mega charges"
            value={`${keyStone.charges} / ${KEY_STONE_CHARGES}`}
            onStep={(d) => apply((t) => stepKeyStone(t, d))}
          />
          <button type="button" className={dex.chip} onClick={() => update(rechargeKeyStone)}>
            Recharge
          </button>
        </div>
      )}
    </Panel>
  );
}
