import { use, useId } from 'react';
import { loadItems } from '../data/client';
import type { ItemRecord } from '../data/records';
import { Panel } from '../dex/components/Panel';
import dex from '../dex/dex.module.css';
import { byId } from '../dex/lookups';
import {
  openPotion,
  stepOpenPotion,
  stepPocketQuantity,
  stepPotionCount,
} from '../game/trainerSheet';
import { POTION_IDS, type PotionId } from '../rules';
import { AddRow } from '../sheet/AddRow';
import { itemRefFromText, itemRefText } from '../sheet/itemText';
import { Stepper } from '../sheet/Stepper';
import sheet from '../sheet/sheet.module.css';
import { applyChange, type ApplyChange, type TrainerView } from './useTrainer';

function Pocket({
  title,
  pocket,
  trainer,
  items,
  update,
  apply,
}: {
  title: string;
  pocket: 'bigPocket' | 'smallPocket';
  items: ItemRecord[];
  apply: ApplyChange;
} & Pick<TrainerView, 'trainer' | 'update'>) {
  const listId = useId();
  return (
    <div role="group" aria-label={title} className={sheet.nameList}>
      <h3 className={sheet.groupHead}>{title}</h3>
      {trainer[pocket].length > 0 && (
        <ul>
          {trainer[pocket].map((entry, i) => {
            const name = itemRefText(entry.item, items);
            return (
              <li key={i}>
                <Stepper
                  label={name}
                  value={entry.quantity}
                  onStep={(d) => apply((t) => stepPocketQuantity(t, pocket, i, d))}
                />
                <button
                  type="button"
                  className={dex.chip}
                  aria-label={`Remove ${name}`}
                  onClick={() =>
                    update((t) => ({ ...t, [pocket]: t[pocket].filter((_, j) => j !== i) }))
                  }
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <AddRow
        label={`New ${title} item`}
        placeholder="Item"
        button="Add item"
        list={listId}
        onAdd={(text) => {
          const item = itemRefFromText(text, items);
          if (item) update((t) => ({ ...t, [pocket]: [...t[pocket], { item, quantity: 1 }] }));
        }}
      />
      {/* Every dataset item: its Pocket values don't map to Big and Small. */}
      <datalist id={listId}>
        {items.map((i) => (
          <option key={i._id} value={i.Name} />
        ))}
      </datalist>
    </div>
  );
}

function Potions({
  trainer,
  items,
  apply,
}: { items: ItemRecord[]; apply: ApplyChange } & Pick<TrainerView, 'trainer'>) {
  const records = byId(items);
  const name = (id: PotionId) => records.get(id)?.Name ?? id;
  /** HP units in one bottle, from the dataset. */
  const units = (id: PotionId) => records.get(id)?.HealthRestored ?? 0;
  const open = trainer.openPotion;
  return (
    <div role="group" aria-label="Potions Pocket">
      <h3 className={sheet.groupHead}>Potions Pocket</h3>
      {POTION_IDS.map((id) => (
        <div key={id} className={sheet.skillRow}>
          <Stepper
            label={name(id)}
            value={trainer.potions[id]}
            onStep={(d) => apply((t) => stepPotionCount(t, id, d))}
          />
          <button
            type="button"
            className={dex.chip}
            aria-label={`Open one ${name(id)}`}
            disabled={trainer.potions[id] <= 0}
            onClick={() => apply((t) => openPotion(t, id, units(id)))}
          >
            Open one
          </button>
        </div>
      ))}
      {open ? (
        <>
          <p className={sheet.number}>Open: {name(open.potionId)}</p>
          <Stepper
            label="Units left"
            value={`${open.unitsLeft} / ${units(open.potionId)}`}
            onStep={(d) => apply((t) => stepOpenPotion(t, d, units(open.potionId)))}
          />
        </>
      ) : (
        <p className={sheet.hint}>No potion open</p>
      )}
    </div>
  );
}

/** Big Pocket, Potions Pocket and Small Pocket. */
export function BackpackSection({ trainer, update }: TrainerView) {
  const items = use(loadItems());
  const apply = applyChange({ trainer, update });
  return (
    <Panel title="Backpack">
      <Pocket
        title="Big Pocket"
        pocket="bigPocket"
        trainer={trainer}
        items={items}
        update={update}
        apply={apply}
      />
      <Potions trainer={trainer} items={items} apply={apply} />
      <Pocket
        title="Small Pocket"
        pocket="smallPocket"
        trainer={trainer}
        items={items}
        update={update}
        apply={apply}
      />
    </Panel>
  );
}
