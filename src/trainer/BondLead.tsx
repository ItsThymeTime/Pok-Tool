import { useId } from 'react';
import dex from '../dex/dex.module.css';
import { bondHolder, bondTies } from '../game/bond';
import { useSave } from '../save/SaveContext';
import sheet from '../sheet/sheet.module.css';
import { displayName } from '../sheet/useSheet';

/**
 * Which party Pokémon holds the top Battle Bond level (p.614). When several tie, the player
 * picks; otherwise it's shown as text. Nothing when nobody has a level.
 */
export function BondLead() {
  const { data, updateTrainer } = useSave();
  const id = useId();
  const lead = data.trainer?.battleBondLead ?? null;
  const holder = bondHolder(data.pokemon, lead);
  if (!holder) return null;
  const name = (uid: string) => {
    const p = data.pokemon.find((m) => m.uid === uid);
    return p ? displayName(p) : uid;
  };
  const ties = bondTies(data.pokemon);
  if (ties.length < 2) {
    return (
      <p className={sheet.number}>
        Battle Bond lead: {name(holder.uid)}, level {holder.level}
      </p>
    );
  }
  return (
    <div className={sheet.fieldRow}>
      <label htmlFor={id}>Battle Bond lead</label>
      <select
        id={id}
        className={dex.chip}
        value={holder.uid}
        onChange={(e) => {
          const uid = e.target.value;
          updateTrainer((t) => ({ ...t, battleBondLead: uid }));
        }}
      >
        {ties.map((uid) => (
          <option key={uid} value={uid}>
            {name(uid)}
          </option>
        ))}
      </select>
    </div>
  );
}
