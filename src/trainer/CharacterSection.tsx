import { use, useId } from 'react';
import { loadNatures } from '../data/client';
import { Panel } from '../dex/components/Panel';
import dex from '../dex/dex.module.css';
import { byId } from '../dex/lookups';
import { AddRow } from '../sheet/AddRow';
import sheet from '../sheet/sheet.module.css';
import type { TrainerView } from './useTrainer';

/** Nature, concept and achievements. */
export function CharacterSection({ trainer, update }: TrainerView) {
  const natures = use(loadNatures());
  const ids = { nature: useId(), concept: useId() };
  const nature = trainer.natureId ? byId(natures).get(trainer.natureId) : undefined;
  return (
    <Panel title="Character">
      <div className={sheet.fields}>
        <label htmlFor={ids.nature}>Nature</label>
        <div>
          <select
            id={ids.nature}
            className={dex.chip}
            value={trainer.natureId ?? ''}
            onChange={(e) => {
              const natureId = e.target.value || null;
              update((t) => ({ ...t, natureId }));
            }}
          >
            <option value="">None</option>
            {trainer.natureId && !nature && (
              <option value={trainer.natureId}>{trainer.natureId}</option>
            )}
            {natures.map((n) => (
              <option key={n._id} value={n._id}>
                {n.Name}
              </option>
            ))}
          </select>
          {/* Keywords only, never the Confidence (Colton, 2026-12-12). */}
          {nature && <p className={sheet.hint}>{nature.Keywords}</p>}
        </div>

        <label htmlFor={ids.concept}>Concept</label>
        <input
          id={ids.concept}
          className={sheet.input}
          value={trainer.concept}
          onChange={(e) => {
            const concept = e.target.value;
            update((t) => ({ ...t, concept }));
          }}
        />
      </div>

      <div role="group" aria-label="Achievements" className={sheet.nameList}>
        <h3 className={sheet.groupHead}>Achievements</h3>
        {trainer.achievements.length > 0 && (
          <ul>
            {trainer.achievements.map((a, i) => (
              <li key={i}>
                <label>
                  <input
                    type="checkbox"
                    checked={a.done}
                    onChange={(e) => {
                      const done = e.target.checked;
                      update((t) => ({
                        ...t,
                        achievements: t.achievements.map((x, j) => (j === i ? { ...x, done } : x)),
                      }));
                    }}
                  />{' '}
                  {a.text}
                </label>
                <button
                  type="button"
                  className={dex.chip}
                  aria-label={`Remove ${a.text}`}
                  onClick={() =>
                    update((t) => ({
                      ...t,
                      achievements: t.achievements.filter((_, j) => j !== i),
                    }))
                  }
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        <AddRow
          label="New achievement"
          placeholder="Achievement"
          button="Add achievement"
          onAdd={(text) =>
            update((t) => ({ ...t, achievements: [...t.achievements, { text, done: false }] }))
          }
        />
      </div>
    </Panel>
  );
}
