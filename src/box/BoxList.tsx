import { use } from 'react';
import { Link } from 'react-router';
import { loadPokemon, loadPokemonIndex } from '../data/client';
import type { PokemonSummary } from '../data/types';
import { Panel } from '../dex/components/Panel';
import { Sprite } from '../dex/components/Sprite';
import { sheetHref } from '../dex/links';
import { deriveSheet, type PokemonSheet, type Slot } from '../game/pokemonSheet';
import { BOX_COUNT, type DefenseOption } from '../rules';
import { useSave } from '../save/SaveContext';
import { slotLabel } from '../save/slots';
import styles from './box.module.css';

const SPRITE_SIZE = 40;

/** Party first, then Box 1, 2… */
function slotOrder(slot: Slot): number {
  return slot.area === 'party' ? 0 : slot.box + 1;
}

/** The save's Pokémon in groups (Party, Box 1–3), with empty groups left out. */
export function BoxList() {
  const { data } = useSave();
  const index = use(loadPokemonIndex());
  if (data.pokemon.length === 0) {
    return (
      <p className={styles.empty}>
        No Pokémon yet. Add one from the <Link to="/dex">Pokédex</Link>.
      </p>
    );
  }
  const byId = new Map(index.map((s) => [s.id, s]));
  const groups = Array.from({ length: BOX_COUNT + 1 }, (_, g) =>
    data.pokemon.filter((p) => slotOrder(p.slot) === g).sort((a, b) => a.slot.index - b.slot.index),
  );
  return (
    <>
      {groups.map(
        (members) =>
          members.length > 0 && (
            <div key={slotLabel(members[0].slot)} className={styles.group}>
              <Panel title={slotLabel(members[0].slot)}>
                <ul className={styles.list}>
                  {members.map((p) => (
                    <li key={p.uid}>
                      <BoxEntry
                        sheet={p}
                        summary={byId.get(p.speciesId)}
                        defense={data.options.defense}
                      />
                    </li>
                  ))}
                </ul>
              </Panel>
            </div>
          ),
      )}
    </>
  );
}

function BoxEntry({
  sheet,
  summary,
  defense,
}: {
  sheet: PokemonSheet;
  summary: PokemonSummary | undefined;
  defense: DefenseOption;
}) {
  const name = sheet.nickname || sheet.speciesName;
  return (
    <Link to={sheetHref(sheet.uid)} className={styles.mon}>
      {summary && <Sprite image={summary.image} size={SPRITE_SIZE} />}
      <span className={styles.monText}>
        <span className={styles.monName}>{name}</span>
        <span>{sheet.rank}</span>
        {summary ? <Hp sheet={sheet} file={summary.file} defense={defense} /> : <span>HP ?</span>}
      </span>
    </Link>
  );
}

function Hp({
  sheet,
  file,
  defense,
}: {
  sheet: PokemonSheet;
  file: string;
  defense: DefenseOption;
}) {
  const species = use(loadPokemon(file));
  const { currentHp, maxHp } = deriveSheet(sheet, species, defense);
  return (
    <span>
      HP {currentHp}/{maxHp}
    </span>
  );
}
