import { useId, useState } from 'react';
import dex from '../dex/dex.module.css';
import { useReplaceBrokenSave } from '../save/SaveContext';
import type { SaveData } from '../save/types';
import sheetStyles from '../sheet/sheet.module.css';
import styles from './backup.module.css';
import { files } from './download';
import { datedFileName, parseExport, REFUSED } from './file';
import { saveSummary } from './summary';

const NOT_A_SAVE = {
  pokemon: 'That file holds one Pokémon. Choose a full save export.',
  trainer: 'That file holds a trainer. Choose a full save export.',
} as const;

type Step =
  | { kind: 'idle' }
  | { kind: 'choosing'; message: string }
  | { kind: 'confirming'; save: SaveData; exportedAt: string; message: string };

/**
 * On the error screen for a save that fails validation: choose a full save export, confirm,
 * and it's written over the broken save. A copy of the broken save can be downloaded first.
 */
export function ReplaceBrokenSave({
  saved,
  onReplaced,
}: {
  /** The broken save as it was read. */
  saved: unknown;
  onReplaced: () => void;
}) {
  const replaceBrokenSave = useReplaceBrokenSave();
  const id = useId();
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  if (!replaceBrokenSave) return null;

  const cancel = (
    <button type="button" className={dex.chip} onClick={() => setStep({ kind: 'idle' })}>
      Cancel
    </button>
  );

  const read = async (file: File) => {
    // A file the browser can't read is as good as damaged.
    const result = await file.text().then(parseExport, () => ({
      ok: false as const,
      reason: 'damaged' as const,
    }));
    if (!result.ok) setStep({ kind: 'choosing', message: REFUSED[result.reason] });
    else if (result.content.kind !== 'save')
      setStep({ kind: 'choosing', message: NOT_A_SAVE[result.content.kind] });
    else
      setStep({
        kind: 'confirming',
        save: result.content.data,
        exportedAt: result.exportedAt,
        message: '',
      });
  };

  const replace = async (save: SaveData, exportedAt: string) => {
    try {
      await replaceBrokenSave(save, exportedAt);
    } catch (error) {
      console.error("Couldn't replace the save.", error);
      setStep({
        kind: 'confirming',
        save,
        exportedAt,
        message: "The browser couldn't save it, so nothing changed. Try again.",
      });
      return;
    }
    onReplaced();
  };

  if (step.kind === 'idle') {
    return (
      <>
        <p>If you have a full save exported from PokéTool, you can put it in place of this one.</p>
        <button
          type="button"
          className={dex.chip}
          onClick={() => setStep({ kind: 'choosing', message: '' })}
        >
          Replace with a backup file
        </button>
      </>
    );
  }

  if (step.kind === 'choosing') {
    return (
      <>
        <p>
          <label htmlFor={id}>Choose a backup file</label>{' '}
          <input
            id={id}
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const input = e.currentTarget;
              const file = input.files?.[0];
              // Cleared, so choosing the same file again is still a change.
              input.value = '';
              if (file) void read(file);
            }}
          />
        </p>
        <div className={`${styles.actions} ${styles.centred}`}>{cancel}</div>
        <p role="status">{step.message}</p>
      </>
    );
  }

  const { save, exportedAt } = step;
  return (
    <>
      <p>
        {saveSummary(save, 'A trainer') || 'A save with no trainer and no Pokémon'}, exported{' '}
        {new Date(exportedAt).toLocaleDateString()}.
      </p>
      <p>
        This replaces your saved Pokémon. The save that can&apos;t be opened will be lost, so keep a
        copy first if you might want it.
      </p>
      <div className={`${styles.actions} ${styles.centred}`}>
        <button
          type="button"
          className={dex.chip}
          onClick={() =>
            files.download(
              datedFileName(['old', 'save'], new Date()),
              JSON.stringify(saved ?? null, null, 2),
            )
          }
        >
          Keep a copy of the old save
        </button>
        <button
          type="button"
          className={`${dex.chip} ${sheetStyles.danger}`}
          onClick={() => void replace(save, exportedAt)}
        >
          Replace save
        </button>
        {cancel}
      </div>
      <p role="status">{step.message}</p>
    </>
  );
}
