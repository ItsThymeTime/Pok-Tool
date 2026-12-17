import { Suspense } from 'react';
import { DataBoundary } from '../dex/DataBoundary';
import { BattleSection } from '../sheet/BattleSection';
import { BondSection } from '../sheet/BondSection';
import { BuildSection } from '../sheet/BuildSection';
import { CardSection } from '../sheet/CardSection';
import { CombatPanel } from '../sheet/CombatPanel';
import { MovesSection } from '../sheet/MovesSection';
import { VitalsSection } from '../sheet/VitalsSection';
import sheetStyles from '../sheet/sheet.module.css';
import { displayName } from '../sheet/useSheet';
import { GeneratedActions } from './GeneratedActions';
import { GeneratorForm } from './GeneratorForm';
import { useGm } from './GmContext';
import styles from './gm.module.css';
import { cappedNotice, useGeneratedView } from './useGeneratedView';

/** The generated Pokémon in the same sheet sections as a saved one, edited in memory. */
function GeneratedSheet() {
  const view = useGeneratedView();
  if (!view) return null;
  return (
    <article>
      <h2 className={styles.name}>{displayName(view.sheet)}</h2>
      {cappedNotice(view.derived) && (
        <p className={sheetStyles.hint}>Every attribute is at its limit.</p>
      )}
      <div className={sheetStyles.columns}>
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
      {/* A new Pokémon starts with no Sent or Copied message. */}
      <GeneratedActions key={view.sheet.uid} view={view} />
    </article>
  );
}

function ModeLine() {
  const { label, notice, generating } = useGm();
  return (
    <p className={styles.modeLine} role="status">
      {generating ? 'Generating…' : (notice ?? label)}
    </p>
  );
}

/** GM tools: the random Pokémon generator, `#/gm`. */
export function GmScreen() {
  return (
    <section>
      <h1 className="screen-title">GM tools</h1>
      <DataBoundary>
        <GeneratorForm />
        <ModeLine />
        <Suspense fallback={null}>
          <GeneratedSheet />
        </Suspense>
      </DataBoundary>
    </section>
  );
}
