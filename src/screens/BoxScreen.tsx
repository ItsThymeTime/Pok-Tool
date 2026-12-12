import { BoxList } from '../box/BoxList';
import { DataBoundary } from '../dex/DataBoundary';
import { TrainerCard } from '../trainer/TrainerCard';

/** Party and boxes. */
export function BoxScreen() {
  return (
    <section>
      <h1 className="screen-title">Box</h1>
      <DataBoundary>
        <TrainerCard />
        <BoxList />
      </DataBoundary>
    </section>
  );
}
