import { useState } from 'react';
import dex from '../dex/dex.module.css';
import { useSave } from '../save/SaveContext';
import styles from './backup.module.css';
import { ExportButton } from './ExportButton';
import { saveContent } from './file';
import { backupDue, snoozeUntil } from './reminder';

/** A note on the Box when the player's changes haven't been backed up for a while. */
export function BackupReminder() {
  const { data, snoozeBackup } = useSave();
  // The time the screen opened: it doesn't need to appear while the player is looking.
  const [now] = useState(() => Date.now());
  if (!backupDue(data.backup, now)) return null;
  return (
    <section aria-label="Backup reminder" className={styles.reminder}>
      <p>You have changes that aren&apos;t backed up.</p>
      <ExportButton main content={saveContent(data)}>
        Export everything
      </ExportButton>
      <button
        type="button"
        className={dex.chip}
        onClick={() => snoozeBackup(snoozeUntil(Date.now()))}
      >
        Later
      </button>
    </section>
  );
}
