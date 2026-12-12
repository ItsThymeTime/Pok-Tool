import { Panel } from '../dex/components/Panel';
import dex from '../dex/dex.module.css';
import { rechargeKeyStone, stepKeyStone } from '../game/trainerSheet';
import { KEY_STONE_CHARGES } from '../rules';
import { AddRow } from '../sheet/AddRow';
import { Stepper } from '../sheet/Stepper';
import sheet from '../sheet/sheet.module.css';
import { applyChange, type TrainerView } from './useTrainer';

/** The Gym Badge Case and the Key Stone. */
export function BadgesSection({ trainer, update }: TrainerView) {
  const { keyStone } = trainer;
  const apply = applyChange({ trainer, update });
  return (
    <Panel title="Badges and Key Stone">
      <div role="group" aria-label="Gym Badge Case" className={sheet.nameList}>
        <h3 className={sheet.groupHead}>Gym Badge Case</h3>
        {trainer.badges.length > 0 && (
          <ul>
            {trainer.badges.map((badge, i) => (
              <li key={i}>
                <span>{badge}</span>
                <button
                  type="button"
                  className={dex.chip}
                  aria-label={`Remove ${badge}`}
                  onClick={() =>
                    update((t) => ({ ...t, badges: t.badges.filter((_, j) => j !== i) }))
                  }
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        <AddRow
          label="New badge"
          placeholder="Badge"
          button="Add badge"
          onAdd={(badge) => update((t) => ({ ...t, badges: [...t.badges, badge] }))}
        />
      </div>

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
