import { useSaveStatus } from '../save/SaveContext';
import styles from './DeviceShell.module.css';
import { page } from './page';

/** Warns over the screen while the save can't be written, or after another tab wrote it. */
export function SaveErrorBanner() {
  const { saveError, changedElsewhere } = useSaveStatus();
  if (changedElsewhere) {
    return (
      <div className={styles.saveError} role="alert">
        <p>
          This save changed in another tab. Reload to see the changes. Changes made here aren&apos;t
          saved until you reload.
        </p>
        <button type="button" className={styles.bannerButton} onClick={() => page.reload()}>
          Reload
        </button>
      </div>
    );
  }
  if (!saveError) return null;
  return (
    <p className={styles.saveError} role="alert">
      Couldn&apos;t save. Your changes may be lost if you close this page.
    </p>
  );
}
