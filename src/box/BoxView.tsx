import { use, useMemo } from 'react';
import { Link } from 'react-router';
import { loadPokemonIndex } from '../data/client';
import { useUrlState } from '../dex/useUrlState';
import { BOX_COUNT } from '../rules';
import { useSave } from '../save/SaveContext';
import { boxName, partyMembers } from '../save/slots';
import styles from './box.module.css';
import { BoxGrid } from './BoxGrid';
import { boxFromParam, boxParam } from './boxParam';
import { PartyColumn } from './PartyColumn';

/** The party down the left and the current box (from `?box=`) on the right. */
export function BoxView() {
  const { data } = useSave();
  const index = use(loadPokemonIndex());
  const [params, update] = useUrlState();
  const box = boxFromParam(params.get('box'));
  const summaries = useMemo(() => new Map(index.map((s) => [s.id, s])), [index]);
  const showBox = (next: number) => update({ box: boxParam((next + BOX_COUNT) % BOX_COUNT) });

  return (
    <>
      {data.pokemon.length === 0 && (
        <p className={styles.empty}>
          No Pokémon yet. Add one from the <Link to="/dex">Pokédex</Link>.
        </p>
      )}
      <div className={styles.boxwrap}>
        <PartyColumn members={partyMembers(data.pokemon)} summaries={summaries} />
        <BoxGrid
          name={boxName(box, data.boxNames)}
          pokemon={data.pokemon.filter((p) => p.slot.area === 'box' && p.slot.box === box)}
          summaries={summaries}
          onPrevious={() => showBox(box - 1)}
          onNext={() => showBox(box + 1)}
        />
      </div>
    </>
  );
}
