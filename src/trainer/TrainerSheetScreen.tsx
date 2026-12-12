import { DataBoundary } from '../dex/DataBoundary';
import sheet from '../sheet/sheet.module.css';
import { BuildSection } from './BuildSection';
import { CardSection } from './CardSection';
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
        </div>
        <div>
          <BuildSection {...view} />
        </div>
      </div>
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
