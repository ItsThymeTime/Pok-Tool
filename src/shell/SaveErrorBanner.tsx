import { useSaveStatus } from '../save/SaveContext';
import styles from './DeviceShell.module.css';

/** Warns over the screen while the save can't be written. */
export function SaveErrorBanner() {
  const { saveError } = useSaveStatus();
  if (!saveError) return null;
  return (
    <p className={styles.saveError} role="alert">
      Couldn&apos;t save. Your changes may be lost if you close this page.
    </p>
  );
}
