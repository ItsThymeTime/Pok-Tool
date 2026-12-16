import { ExportButton } from '../backup/ExportButton';
import { Panel } from '../dex/components/Panel';
import { DataBoundary } from '../dex/DataBoundary';
import sheet from '../sheet/sheet.module.css';
import { BackpackSection } from './BackpackSection';
import { BadgesSection } from './BadgesSection';
import { BuildSection } from './BuildSection';
import { CardSection } from './CardSection';
import { CharacterSection } from './CharacterSection';
import { BondLead } from './BondLead';
import { TeamList } from './TeamList';
import { NoTrainer } from './TrainerCard';
import { VitalsSection } from './VitalsSection';
import { trainerName, useTrainer } from './useTrainer';

function TrainerSheet() {
  const view = useTrainer();
  if (!view) return <NoTrainer />;
  return (
    <article>
      <h1 className="screen-title">{trainerName(view.trainer)}</h1>
      <div className={sheet.columns}>
        <div>
          <CardSection {...view} />
          <VitalsSection {...view} />
          <CharacterSection {...view} />
          <BadgesSection {...view} />
          <Panel title="Team">
            <TeamList />
            <BondLead />
          </Panel>
        </div>
        <div>
          <BuildSection {...view} />
          <BackpackSection {...view} />
        </div>
      </div>
      <ExportButton content={{ kind: 'trainer', data: view.trainer }}>Export trainer</ExportButton>
    </article>
  );
}

/** The full trainer sheet. */
export function TrainerSheetScreen() {
  return (
    <DataBoundary>
      <TrainerSheet />
    </DataBoundary>
  );
}
