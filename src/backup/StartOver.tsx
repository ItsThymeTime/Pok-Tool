import { useState } from 'react';
import { Panel } from '../dex/components/Panel';
import dex from '../dex/dex.module.css';
import { useSave } from '../save/SaveContext';
import { emptySave } from '../save/types';
import sheetStyles from '../sheet/sheet.module.css';
import styles from './backup.module.css';
import { ExportButton } from './ExportButton';
import { saveContent } from './file';
import { hasContent, saveSummary } from './summary';

/** "Start over", then a confirm step that erases the whole save. */
export function StartOver() {
  const { data, replaceSave } = useSave();
  const [step, setStep] = useState<'idle' | 'confirming' | 'done'>('idle');
  if (!hasContent(data)) {
    return step === 'done' ? <p role="status">Started a new save.</p> : null;
  }
  const summary = saveSummary(data, 'your trainer');
  return (
    <Panel title="Start over">
      {step === 'confirming' ? (
        <>
          <p>
            Erase {summary ? `${summary}, box names` : 'your box names'} and options? This
            can&apos;t be undone.
          </p>
          <div className={styles.actions}>
            <ExportButton content={saveContent(data)}>Export current save first</ExportButton>
            <button
              type="button"
              className={`${dex.chip} ${sheetStyles.danger}`}
              onClick={() => {
                replaceSave(emptySave());
                setStep('done');
              }}
            >
              Erase everything
            </button>
            <button type="button" className={dex.chip} onClick={() => setStep('idle')}>
              Cancel
            </button>
          </div>
        </>
      ) : (
        <>
          <p>Erase this save and begin a new one.</p>
          <button type="button" className={dex.chip} onClick={() => setStep('confirming')}>
            Start over
          </button>
        </>
      )}
    </Panel>
  );
}
