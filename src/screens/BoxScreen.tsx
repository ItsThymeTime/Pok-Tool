import { BoxList } from '../box/BoxList';
import { DataBoundary } from '../dex/DataBoundary';

/** Party and boxes. */
export function BoxScreen() {
  return (
    <section>
      <h1 className="screen-title">Box</h1>
      <DataBoundary>
        <BoxList />
      </DataBoundary>
    </section>
  );
}
