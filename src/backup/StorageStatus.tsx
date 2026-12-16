import { useEffect, useState } from 'react';
import dex from '../dex/dex.module.css';
import { askToKeepStorage, storageKept } from '../save/persist';

/** Whether the browser has promised to keep the save, and a button to ask when it hasn't. */
export function StorageStatus() {
  // Undefined until the browser answers.
  const [kept, setKept] = useState<boolean | null>();
  useEffect(() => {
    let shown = true;
    void storageKept().then((answer) => {
      if (shown) setKept(answer);
    });
    return () => {
      shown = false;
    };
  }, []);

  if (kept === undefined) return null;
  if (kept) return <p>This browser has agreed to keep your save.</p>;
  if (kept === null) {
    return (
      <p>
        This browser can&apos;t say whether it will keep your save. Export a backup now and then.
      </p>
    );
  }
  return (
    <>
      <p>
        This browser may clear your save if it runs short of space. Export a backup now and then.
      </p>
      <button
        type="button"
        className={dex.chip}
        onClick={async () => setKept(await askToKeepStorage())}
      >
        Ask the browser to keep it
      </button>
    </>
  );
}
