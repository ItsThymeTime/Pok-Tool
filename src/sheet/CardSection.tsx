import { use, useId, useState } from 'react';
import { Link } from 'react-router';
import { loadItems, loadNatures, loadPokemonIndex } from '../data/client';
import { normalizeName } from '../data/normalize';
import type { ItemRecord } from '../data/records';
import { Panel } from '../dex/components/Panel';
import { Sprite } from '../dex/components/Sprite';
import { TypeBadge } from '../dex/components/TypeBadge';
import dex from '../dex/dex.module.css';
import { pokemonHref } from '../dex/links';
import { byId } from '../dex/lookups';
import { speciesAbilities, type HeldItem, type PokemonSheet } from '../game/pokemonSheet';
import { RANKS, STATUS_CONDITIONS, type Rank, type StatusCondition } from '../rules';
import styles from './sheet.module.css';
import { SpeciesChange } from './SpeciesChange';
import type { SheetView } from './useSheet';

const SPRITE_SIZE = 120;
/** The item pocket the held item datalist offers. */
const HELD_ITEMS_POCKET = 'HeldItems';

/** Text matching a held item's name is that item; other text is kept as typed; blank is none. */
function heldItemFromText(text: string, items: ItemRecord[]): HeldItem | null {
  if (text.trim() === '') return null;
  const match = items.find((i) => normalizeName(i.Name) === normalizeName(text));
  return match ? { kind: 'item', itemId: match._id } : { kind: 'text', text };
}

function heldItemText(held: HeldItem | null, items: ItemRecord[]): string {
  if (!held) return '';
  if (held.kind === 'text') return held.text;
  return byId(items).get(held.itemId)?.Name ?? held.itemId;
}

function statusLine(sheet: PokemonSheet, fainted: boolean): string {
  if (fainted) return 'Fainted';
  return sheet.statuses.length > 0 ? sheet.statuses.join(', ') : 'Healthy';
}

/** Species, nickname, types, ability, rank, nature, held item, status, size and weight. */
export function CardSection(view: SheetView) {
  const { sheet, species, derived, update } = view;
  const index = use(loadPokemonIndex());
  const natures = use(loadNatures());
  const allItems = use(loadItems());
  const heldItems = allItems.filter((i) => i.Pocket === HELD_ITEMS_POCKET);
  const ids = { nickname: useId(), ability: useId(), rank: useId(), nature: useId() };
  const itemIds = { input: useId(), list: useId() };
  // The typed text, kept apart from the save so an item match doesn't rewrite it mid-word.
  const [itemText, setItemText] = useState(() => heldItemText(sheet.heldItem, allItems));

  const summary = index.find((s) => s.id === species._id);
  const abilities = speciesAbilities(species);
  if (sheet.ability && !abilities.includes(sheet.ability)) abilities.push(sheet.ability);
  const nature = sheet.natureId ? byId(natures).get(sheet.natureId) : undefined;
  const types = [species.Type1, species.Type2].filter((t) => t !== '');

  const toggleStatus = (condition: StatusCondition, on: boolean) =>
    update((s) => ({
      ...s,
      statuses: STATUS_CONDITIONS.filter((c) => (c === condition ? on : s.statuses.includes(c))),
    }));

  return (
    <Panel title="Card">
      <div className={styles.cardTop}>
        <Sprite image={species.Image} alt={species.Name} size={SPRITE_SIZE} />
        <div className={styles.cardName}>
          {summary ? (
            <Link to={pokemonHref(summary.file)} className={styles.speciesLink}>
              {species.Name}
            </Link>
          ) : (
            <span>{species.Name}</span>
          )}
          <div>
            {types.map((t) => (
              <TypeBadge key={t} type={t} />
            ))}
          </div>
          <p className={styles.statusLine}>{statusLine(sheet, derived.fainted)}</p>
          <SpeciesChange {...view} />
        </div>
      </div>

      <div className={styles.fields}>
        <label htmlFor={ids.nickname}>Nickname</label>
        <input
          id={ids.nickname}
          className={styles.input}
          value={sheet.nickname}
          onChange={(e) => {
            const nickname = e.target.value;
            update((s) => ({ ...s, nickname }));
          }}
        />

        <label htmlFor={ids.ability}>Ability</label>
        <select
          id={ids.ability}
          className={dex.chip}
          value={sheet.ability}
          onChange={(e) => {
            const ability = e.target.value;
            update((s) => ({ ...s, ability }));
          }}
        >
          {abilities.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        <label htmlFor={ids.rank}>Rank</label>
        <select
          id={ids.rank}
          className={dex.chip}
          value={sheet.rank}
          onChange={(e) => {
            const rank = e.target.value as Rank;
            update((s) => ({ ...s, rank }));
          }}
        >
          {RANKS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>

        <label htmlFor={ids.nature}>Nature</label>
        <div>
          <select
            id={ids.nature}
            className={dex.chip}
            value={sheet.natureId ?? ''}
            onChange={(e) => {
              const natureId = e.target.value || null;
              update((s) => ({ ...s, natureId }));
            }}
          >
            <option value="">None</option>
            {sheet.natureId && !nature && <option value={sheet.natureId}>{sheet.natureId}</option>}
            {natures.map((n) => (
              <option key={n._id} value={n._id}>
                {n.Name}
              </option>
            ))}
          </select>
          {nature && (
            <p className={styles.hint}>
              Confidence {nature.Confidence} · {nature.Keywords}
            </p>
          )}
        </div>

        <label htmlFor={itemIds.input}>Held item</label>
        <div>
          <input
            id={itemIds.input}
            className={styles.input}
            list={itemIds.list}
            value={itemText}
            onChange={(e) => {
              const text = e.target.value;
              setItemText(text);
              const heldItem = heldItemFromText(text, heldItems);
              update((s) => ({ ...s, heldItem }));
            }}
          />
          <datalist id={itemIds.list}>
            {heldItems.map((i) => (
              <option key={i._id} value={i.Name} />
            ))}
          </datalist>
        </div>

        <span>Size</span>
        <span>
          {species.Height.Meters} m · {species.Height.Feet} ft
        </span>
        <span>Weight</span>
        <span>
          {species.Weight.Kilograms} kg · {species.Weight.Pounds} lb
        </span>
      </div>

      <fieldset className={styles.statuses}>
        <legend>Status</legend>
        {STATUS_CONDITIONS.map((c) => (
          <label key={c}>
            <input
              type="checkbox"
              checked={sheet.statuses.includes(c)}
              onChange={(e) => toggleStatus(c, e.target.checked)}
            />{' '}
            {c}
          </label>
        ))}
      </fieldset>
    </Panel>
  );
}
