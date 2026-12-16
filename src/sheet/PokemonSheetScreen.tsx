import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ExportButton } from '../backup/ExportButton';
import { pokemonContent } from '../backup/file';
import { DataBoundary } from '../dex/DataBoundary';
import { NotFound } from '../dex/components/NotFound';
import dex from '../dex/dex.module.css';
import { useSave } from '../save/SaveContext';
import { BattleSection } from './BattleSection';
import { BondSection } from './BondSection';
import { BuildSection } from './BuildSection';
import { CardSection } from './CardSection';
import { CombatPanel } from './CombatPanel';
import { MovesSection } from './MovesSection';
import { VitalsSection } from './VitalsSection';
import styles from './sheet.module.css';
import { displayName, useSheet } from './useSheet';

/** "Release", then a confirm step that removes the Pokémon and goes back to the Box. */
function ReleaseButton({ uid, name }: { uid: string; name: string }) {
  const { releasePokemon } = useSave();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <button type="button" className={dex.chip} onClick={() => setConfirming(true)}>
        Release
      </button>
    );
  }
  return (
    <div className={styles.release}>
      <p>Release {name}? This can&apos;t be undone.</p>
      <button
        type="button"
        className={`${dex.chip} ${styles.danger}`}
        onClick={() => {
          releasePokemon(uid);
          navigate('/box');
        }}
      >
        Yes, release
      </button>{' '}
      <button type="button" className={dex.chip} onClick={() => setConfirming(false)}>
        Cancel
      </button>
    </div>
  );
}

function Sheet({ uid }: { uid: string }) {
  const view = useSheet(uid);
  if ('missing' in view) {
    if (!view.sheet) {
      return <NotFound what="Pokémon" backTo="/box" backLabel="Back to the Box" />;
    }
    const name = view.sheet.speciesName;
    return (
      <section>
        <h1 className="screen-title">{displayName(view.sheet)}</h1>
        <p>{name} isn&apos;t in the Pokédex any more, so its sheet can&apos;t be shown.</p>
        <div className={styles.sheetActions}>
          <ExportButton content={pokemonContent(view.sheet)}>Export</ExportButton>
          <ReleaseButton uid={uid} name={displayName(view.sheet)} />
        </div>
      </section>
    );
  }
  const name = displayName(view.sheet);
  return (
    <article>
      <h1 className="screen-title">{name}</h1>
      <div className={styles.columns}>
        <div>
          <CardSection {...view} />
          <VitalsSection {...view} />
          <BattleSection {...view} />
          <CombatPanel {...view} />
        </div>
        <div>
          <MovesSection {...view} />
          <BuildSection {...view} />
          <BondSection {...view} />
        </div>
      </div>
      <div className={styles.sheetActions}>
        <ExportButton content={pokemonContent(view.sheet)}>Export</ExportButton>
        <ReleaseButton uid={uid} name={name} />
      </div>
    </article>
  );
}

/** A saved Pokémon's sheet: `#/box/pokemon/<uid>`. */
export function PokemonSheetScreen() {
  const { uid = '' } = useParams();
  return (
    <DataBoundary>
      <Sheet key={uid} uid={uid} />
    </DataBoundary>
  );
}
