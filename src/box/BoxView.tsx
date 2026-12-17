import { use, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { loadMeta, loadPokemonIndex } from '../data/client';
import { backupHref } from '../dex/links';
import { useUrlState } from '../dex/useUrlState';
import type { Slot } from '../game/pokemonSheet';
import { BOX_COUNT, PARTY_SIZE } from '../rules';
import { useSave } from '../save/SaveContext';
import { boxName, partyMembers } from '../save/slots';
import styles from './box.module.css';
import { AllBoxes } from './AllBoxes';
import { BoxGrid } from './BoxGrid';
import { BoxSearch } from './BoxSearch';
import { boxFromParam, boxParam } from './boxParam';
import { PartyColumn } from './PartyColumn';
import { SelectionBar } from './SelectionBar';
import type { SlotActions } from './slotActions';

/**
 * The party down the left and the current box (from `?box=`) on the right. A tap
 * selects a Pokémon; with one selected, a tap on another slot moves it there.
 * The selection survives switching boxes.
 */
export function BoxView() {
  const { data, movePokemon, renameBox } = useSave();
  const index = use(loadPokemonIndex());
  // Sprites read this; loading it here keeps opening All boxes or Search from suspending the screen.
  use(loadMeta());
  const [params, update] = useUrlState();
  const box = boxFromParam(params.get('box'));
  const summaries = useMemo(() => new Map(index.map((s) => [s.id, s])), [index]);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  // A selected Pokémon that's gone (released in another screen) is no selection.
  const selected = data.pokemon.find((p) => p.uid === selectedUid);

  // The box last asked for. Two quick taps can both land before the screen re-renders,
  // so Previous and Next step from this, not from the box on screen.
  const requestedBox = useRef(box);
  useLayoutEffect(() => {
    requestedBox.current = box;
  }, [box]);
  const showBox = (next: number) => {
    requestedBox.current = (next + BOX_COUNT) % BOX_COUNT;
    update({ box: boxParam(requestedBox.current) });
  };
  const stepBox = (step: number) => showBox(requestedBox.current + step);
  const select = (uid: string | null) => {
    setSelectedUid(uid);
    setMessage('');
  };
  const move = (uid: string, slot: Slot) => {
    const result = movePokemon(uid, slot);
    if (result.ok) select(null);
    else setMessage(`The party is full (${PARTY_SIZE}).`);
  };
  const actions: SlotActions = {
    selected: selected?.uid ?? null,
    tap: (slot, occupant) => {
      if (!selected) {
        if (occupant) select(occupant.uid);
      } else if (occupant?.uid === selected.uid) {
        select(null);
      } else {
        move(selected.uid, slot);
      }
    },
    drop: move,
  };

  return (
    <>
      {data.pokemon.length === 0 && (
        <p className={styles.empty}>
          No Pokémon yet. Add one from the <Link to="/dex">Pokédex</Link>.
        </p>
      )}
      <div className={styles.boxwrap}>
        <PartyColumn members={partyMembers(data.pokemon)} summaries={summaries} actions={actions} />
        <div>
          {showSearch && (
            <BoxSearch
              pokemon={data.pokemon}
              names={data.boxNames}
              summaries={summaries}
              onChoose={(sheet) => {
                if (sheet.slot.area === 'box') showBox(sheet.slot.box);
                setShowAll(false);
                setShowSearch(false);
                select(sheet.uid);
              }}
            />
          )}
          {showAll ? (
            <AllBoxes
              pokemon={data.pokemon}
              names={data.boxNames}
              summaries={summaries}
              onChoose={(next) => {
                showBox(next);
                setShowAll(false);
              }}
            />
          ) : (
            <BoxGrid
              box={box}
              name={boxName(box, data.boxNames)}
              pokemon={data.pokemon.filter((p) => p.slot.area === 'box' && p.slot.box === box)}
              summaries={summaries}
              onPrevious={() => stepBox(-1)}
              onNext={() => stepBox(1)}
              onRename={(name) => renameBox(box, name)}
              actions={actions}
            />
          )}
          <SelectionBar
            selected={selected}
            message={message}
            showHint={data.pokemon.length > 0}
            onCancel={() => select(null)}
          />
          <div className={styles.boxActions}>
            <button
              type="button"
              className={styles.actionButton}
              aria-pressed={showAll}
              onClick={() => setShowAll((open) => !open)}
            >
              <span aria-hidden="true">▦</span> All boxes
            </button>
            <button
              type="button"
              className={styles.actionButton}
              aria-pressed={showSearch}
              onClick={() => setShowSearch((open) => !open)}
            >
              <span aria-hidden="true">⌕</span> Search
            </button>
            <Link to={backupHref} className={styles.actionButton}>
              <span aria-hidden="true">⇩</span> Export / Import
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
