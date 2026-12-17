import { use, useState } from 'react';
import { Link } from 'react-router';
import { ExportButton } from '../backup/ExportButton';
import { pokemonContent } from '../backup/file';
import {
  loadEvolutions,
  loadMoves,
  loadNatures,
  loadPokemon,
  loadPokemonIndex,
} from '../data/client';
import dex from '../dex/dex.module.css';
import { sheetHref } from '../dex/links';
import { normalFormIds, pokemonText, toNormalForm } from '../game/generatorOutput';
import type { PokemonSummary } from '../data/types';
import { useSave } from '../save/SaveContext';
import { slotLabel } from '../save/slots';
import sheetStyles from '../sheet/sheet.module.css';
import type { SheetView } from '../sheet/useSheet';
import { useGm } from './GmContext';

type SendOutcome = { kind: 'sent'; uid: string; where: string } | { kind: 'full' } | null;
type CopyOutcome = 'copied' | 'blocked' | null;

/** Re-roll, Send to Box, Export and Copy as text, under the generated sheet. */
export function GeneratedActions({ view }: { view: SheetView }) {
  const { generate } = useGm();
  const { data, importPokemon } = useSave();
  const index = use(loadPokemonIndex());
  const { families } = use(loadEvolutions());
  const moves = use(loadMoves());
  const natures = use(loadNatures());
  const [sent, setSent] = useState<SendOutcome>(null);
  const [copy, setCopy] = useState<CopyOutcome>(null);
  /** The normal forms to choose between, when a battle form has more than one (Ultra Burst). */
  const [choosing, setChoosing] = useState<PokemonSummary[] | null>(null);
  const { sheet } = view;
  const family = families.find((f) => f.id === view.species.familyId);
  /** A Mega or switch form goes to the Box as its normal form (Colton, 2026-12-16 and -17). */
  const normalForms = normalFormIds(sheet.speciesId, family).flatMap(
    (id) => index.find((s) => s.id === id) ?? [],
  );

  /** Sends a copy, as `normal` when given. Each press adds another copy: importPokemon gives a
   * uid already in the save a new one. */
  const sendAs = async (normal: PokemonSummary | null) => {
    setChoosing(null);
    const boxed = normal ? toNormalForm(sheet, await loadPokemon(normal.file), Math.random) : sheet;
    const { slot: _, ...portable } = boxed;
    const result = importPokemon(portable, { replace: false });
    setSent(
      result.ok
        ? { kind: 'sent', uid: result.uid, where: slotLabel(result.slot, data.boxNames) }
        : { kind: 'full' },
    );
  };

  const send = () => {
    setSent(null);
    if (normalForms.length > 1) setChoosing(normalForms);
    else void sendAs(normalForms[0] ?? null);
  };

  const copyText = async () => {
    const nature = natures.find((n) => n._id === sheet.natureId)?.Name ?? null;
    try {
      if (!navigator.clipboard) throw new Error('No clipboard');
      await navigator.clipboard.writeText(pokemonText(view, moves, nature));
      setCopy('copied');
    } catch {
      setCopy('blocked');
    }
  };

  return (
    <div>
      <div className={sheetStyles.sheetActions}>
        <button
          type="button"
          className={dex.chip}
          onClick={() => {
            setSent(null);
            setCopy(null);
            void generate();
          }}
        >
          Re-roll
        </button>
        <button type="button" className={`${dex.chip} ${dex.chipOn}`} onClick={send}>
          Send to Box
        </button>
        <ExportButton content={pokemonContent(sheet)}>Export</ExportButton>
        <button type="button" className={dex.chip} onClick={() => void copyText()}>
          Copy as text
        </button>
      </div>
      {choosing && (
        <div role="group" aria-label="Send to the Box as" className={sheetStyles.sheetActions}>
          <p>Send it to the Box as:</p>
          {choosing.map((s) => (
            <button key={s.id} type="button" className={dex.chip} onClick={() => void sendAs(s)}>
              {s.name}
            </button>
          ))}
          <button type="button" className={dex.chip} onClick={() => setChoosing(null)}>
            Cancel
          </button>
        </div>
      )}
      {sent?.kind === 'sent' && (
        <p role="status">
          Sent to {sent.where} · <Link to={sheetHref(sent.uid)}>Open sheet</Link>
        </p>
      )}
      {sent?.kind === 'full' && <p role="status">Your party and boxes are full.</p>}
      {copy === 'copied' && <p role="status">Copied.</p>}
      {copy === 'blocked' && <p role="status">Couldn&apos;t copy: your browser blocked it.</p>}
    </div>
  );
}
