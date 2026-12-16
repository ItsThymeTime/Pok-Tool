import { Panel } from '../dex/components/Panel';
import { DataBoundary } from '../dex/DataBoundary';
import { useSave } from '../save/SaveContext';
import styles from './backup.module.css';
import { ExportButton } from './ExportButton';
import { saveContent } from './file';
import { ImportPanel } from './ImportPanel';
import { StartOver } from './StartOver';
import { StorageStatus } from './StorageStatus';

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function ExportPanel() {
  const { data } = useSave();
  const exportedAt = Date.parse(data.backup?.exportedAt ?? '');
  return (
    <Panel title="Export">
      <p>Save a copy to keep, or to open on another device.</p>
      <div className={styles.actions}>
        <ExportButton main content={saveContent(data)}>
          Export everything
        </ExportButton>
        {data.trainer && (
          <ExportButton content={{ kind: 'trainer', data: data.trainer }}>
            Export trainer
          </ExportButton>
        )}
      </div>
      <p className={styles.note}>
        {Number.isNaN(exportedAt)
          ? "You haven't exported this save yet."
          : `Last exported: ${DATE.format(exportedAt)}`}
      </p>
      <p className={styles.note}>To export one Pokémon, open its sheet.</p>
    </Panel>
  );
}

/** Exporting, importing and starting over: `#/box/backup`. */
export function BackupScreen() {
  return (
    <section>
      <h1 className="screen-title">Backup</h1>
      <DataBoundary>
        <div className={styles.panels}>
          <ExportPanel />
          <ImportPanel />
          <Panel title="This browser">
            <StorageStatus />
          </Panel>
          <StartOver />
        </div>
      </DataBoundary>
    </section>
  );
}
