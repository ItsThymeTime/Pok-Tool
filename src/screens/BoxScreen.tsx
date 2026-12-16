import { BackupReminder } from '../backup/BackupReminder';
import { BoxView } from '../box/BoxView';
import { DataBoundary } from '../dex/DataBoundary';
import { TrainerCard } from '../trainer/TrainerCard';

/** Party and boxes. */
export function BoxScreen() {
  return (
    <section>
      <h1 className="screen-title">Box</h1>
      <DataBoundary>
        <BackupReminder />
        <TrainerCard />
        <BoxView />
      </DataBoundary>
    </section>
  );
}
