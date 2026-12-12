import { use } from 'react';
import { Link } from 'react-router';
import { loadItems, loadPokemon, loadPokemonIndex } from '../data/client';
import type { PokemonSummary } from '../data/types';
import box from '../box/box.module.css';
import { Sprite } from '../dex/components/Sprite';
import { sheetHref } from '../dex/links';
import { deriveSheet, type PokemonSheet } from '../game/pokemonSheet';
import { useSave } from '../save/SaveContext';
import { itemRefText } from '../sheet/itemText';
import { displayName } from '../sheet/useSheet';
import styles from './trainer.module.css';

const SPRITE_SIZE = 40;
const COMPACT_SPRITE_SIZE = 32;

/** The party, live from the save, in slot order (until 3c, the first six slots filled). */
function useParty(): PokemonSheet[] {
  const { data } = useSave();
  return data.pokemon
    .filter((p) => p.slot.area === 'party')
    .sort((a, b) => a.slot.index - b.slot.index);
}

function Hp({ sheet, file }: { sheet: PokemonSheet; file: string }) {
  const { options } = useSave().data;
  const species = use(loadPokemon(file));
  const { currentHp, maxHp } = deriveSheet(sheet, species, options.defense);
  return (
    <span>
      HP {currentHp}/{maxHp}
    </span>
  );
}

function Member({ sheet, summary }: { sheet: PokemonSheet; summary: PokemonSummary | undefined }) {
  const items = use(loadItems());
  const held = itemRefText(sheet.heldItem, items);
  return (
    <Link to={sheetHref(sheet.uid)} className={box.mon}>
      {summary && <Sprite image={summary.image} size={SPRITE_SIZE} />}
      <span className={box.monText}>
        <span className={box.monName}>{displayName(sheet)}</span>
        <span>{sheet.rank}</span>
        {held && <span>{held}</span>}
        {summary ? <Hp sheet={sheet} file={summary.file} /> : <span>HP ?</span>}
      </span>
    </Link>
  );
}

/**
 * The trainer's team: the party, read live from the save. Full on the trainer sheet;
 * compact (sprites only) on the Box card.
 */
export function TeamList({ compact = false }: { compact?: boolean }) {
  const party = useParty();
  const index = use(loadPokemonIndex());
  if (party.length === 0) {
    return compact ? null : <p>No Pokémon in the party yet.</p>;
  }
  const byId = new Map(index.map((s) => [s.id, s]));
  if (compact) {
    return (
      <ul className={styles.teamRow}>
        {party.map((p) => {
          const summary = byId.get(p.speciesId);
          const name = displayName(p);
          return (
            <li key={p.uid}>
              <Link to={sheetHref(p.uid)} aria-label={name} title={name}>
                {summary ? <Sprite image={summary.image} size={COMPACT_SPRITE_SIZE} /> : name}
              </Link>
            </li>
          );
        })}
      </ul>
    );
  }
  return (
    <ul className={box.list}>
      {party.map((p) => (
        <li key={p.uid}>
          <Member sheet={p} summary={byId.get(p.speciesId)} />
        </li>
      ))}
    </ul>
  );
}
