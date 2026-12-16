import { useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Panel } from '../dex/components/Panel';
import dex from '../dex/dex.module.css';
import { sheetHref } from '../dex/links';
import type { TrainerSheet } from '../game/trainerSheet';
import { BOX_COUNT } from '../rules';
import { useSave } from '../save/SaveContext';
import { slotLabel } from '../save/slots';
import type { SaveData } from '../save/types';
import sheetStyles from '../sheet/sheet.module.css';
import { displayName } from '../sheet/useSheet';
import styles from './backup.module.css';
import { ExportButton } from './ExportButton';
import { parseExport, saveContent, type ParseResult, type PortablePokemon } from './file';
import { hasContent, saveSummary } from './summary';

const REFUSED: Record<Extract<ParseResult, { ok: false }>['reason'], string> = {
  'not-poketool': "That isn't a PokéTool file.",
  newer:
    'That file is from a newer version of PokéTool. Reload the page to update, then try again.',
  damaged: 'That file is damaged, so nothing was imported.',
};

interface ChoiceProps {
  /** Ends the choice, with what happened. */
  onDone(result: ReactNode): void;
  /** The Cancel button. */
  cancel: ReactNode;
}

function PokemonChoice({ sheet, onDone, cancel }: ChoiceProps & { sheet: PortablePokemon }) {
  const { data, importPokemon } = useSave();
  const name = displayName(sheet);
  const existing = data.pokemon.find((p) => p.uid === sheet.uid);
  const add = () => {
    const result = importPokemon(sheet, { replace: false });
    onDone(
      result.ok ? (
        <>
          Added {name} to your {slotLabel(result.slot, data.boxNames)}.{' '}
          <Link to={sheetHref(result.uid)}>Open sheet</Link>
        </>
      ) : (
        `Your party and all ${BOX_COUNT} boxes are full.`
      ),
    );
  };
  return (
    <>
      <p>
        {name === sheet.speciesName ? name : `${name} (${sheet.speciesName})`}, {sheet.rank}
      </p>
      {existing && (
        <p>
          You already have this Pokémon: {displayName(existing)}, in{' '}
          {existing.slot.area === 'party' ? 'your party' : slotLabel(existing.slot, data.boxNames)}.
        </p>
      )}
      <div className={styles.actions}>
        {existing && (
          <button
            type="button"
            className={`${dex.chip} ${sheetStyles.danger}`}
            onClick={() => {
              importPokemon(sheet, { replace: true });
              onDone(`Replaced ${displayName(existing)}.`);
            }}
          >
            Replace it
          </button>
        )}
        <button type="button" className={`${dex.chip} ${dex.chipOn}`} onClick={add}>
          {existing ? 'Add a copy' : 'Add to Box'}
        </button>
        {cancel}
      </div>
    </>
  );
}

function TrainerChoice({ trainer, onDone, cancel }: ChoiceProps & { trainer: TrainerSheet }) {
  const { data, importTrainer } = useSave();
  const current = data.trainer;
  const currentName = current?.name.trim();
  return (
    <>
      <p>Trainer: {trainer.name.trim() || 'no name'}</p>
      {current && (
        <p>
          This replaces your trainer{currentName ? `, ${currentName}` : ''}. This can&apos;t be
          undone.
        </p>
      )}
      <div className={styles.actions}>
        <button
          type="button"
          className={`${dex.chip} ${current ? sheetStyles.danger : dex.chipOn}`}
          onClick={() => {
            importTrainer(trainer);
            onDone('Imported your trainer.');
          }}
        >
          {current ? 'Replace trainer' : 'Import trainer'}
        </button>
        {cancel}
      </div>
    </>
  );
}

function SaveChoice({
  save,
  exportedAt,
  onDone,
  cancel,
}: ChoiceProps & { save: SaveData; exportedAt: string }) {
  const { data, replaceSave } = useSave();
  const replaces = hasContent(data);
  return (
    <>
      <p>{saveSummary(save, 'A trainer') || 'A save with no trainer and no Pokémon'}</p>
      {replaces && (
        <p>
          This replaces everything: {saveSummary(data, 'your trainer') || 'your box names'}. This
          can&apos;t be undone.
        </p>
      )}
      <div className={styles.actions}>
        {replaces && (
          <ExportButton content={saveContent(data)}>Export current save first</ExportButton>
        )}
        <button
          type="button"
          className={`${dex.chip} ${replaces ? sheetStyles.danger : dex.chipOn}`}
          onClick={() => {
            replaceSave(save, exportedAt);
            onDone('Imported your save.');
          }}
        >
          {replaces ? 'Replace everything' : 'Import save'}
        </button>
        {cancel}
      </div>
    </>
  );
}

/** Reads a file and shows what's in it; nothing is written until the player confirms. */
export function ImportPanel() {
  const id = useId();
  const [chosen, setChosen] = useState<Extract<ParseResult, { ok: true }> | null>(null);
  const [message, setMessage] = useState<ReactNode>(null);

  const read = async (file: File) => {
    // A file the browser can't read is as good as damaged.
    const result = await file.text().then(parseExport, () => ({
      ok: false as const,
      reason: 'damaged' as const,
    }));
    setChosen(result.ok ? result : null);
    setMessage(result.ok ? null : REFUSED[result.reason]);
  };
  const choice: ChoiceProps = {
    onDone: (result) => {
      setChosen(null);
      setMessage(result);
    },
    cancel: (
      <button type="button" className={dex.chip} onClick={() => setChosen(null)}>
        Cancel
      </button>
    ),
  };

  return (
    <Panel title="Import">
      <p>Open a file exported from PokéTool: one Pokémon, a trainer or a full save.</p>
      <p>
        <label htmlFor={id}>Import a file</label>{' '}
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
      {chosen?.content.kind === 'pokemon' && (
        <PokemonChoice sheet={chosen.content.data} {...choice} />
      )}
      {chosen?.content.kind === 'trainer' && (
        <TrainerChoice trainer={chosen.content.data} {...choice} />
      )}
      {chosen?.content.kind === 'save' && (
        <SaveChoice save={chosen.content.data} exportedAt={chosen.exportedAt} {...choice} />
      )}
      <p role="status" className={styles.message}>
        {message}
      </p>
    </Panel>
  );
}
