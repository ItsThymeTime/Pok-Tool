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
import { megaBaseId, megaToNormal, pokemonText } from '../game/generatorOutput';
import type { PokemonSheet } from '../game/pokemonSheet';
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
  const { sheet } = view;

  /** A Mega goes to the Box as its normal form (design 2026-12-16); anything else as it is. */
  const forTheBox = async (): Promise<PokemonSheet> => {
    if (!index.find((s) => s.id === sheet.speciesId)?.isMega) return sheet;
    const family = families.find((f) => f.id === view.species.familyId);
    const normal = index.find((s) => s.id === megaBaseId(sheet.speciesId, family));
    if (!normal) return sheet;
    return megaToNormal(sheet, await loadPokemon(normal.file), Math.random);
  };

  const send = async () => {
    const { slot: _, ...portable } = await forTheBox();
    // Each press adds another copy: importPokemon gives a uid already in the save a new one.
    const result = importPokemon(portable, { replace: false });
    setSent(
      result.ok
        ? { kind: 'sent', uid: result.uid, where: slotLabel(result.slot, data.boxNames) }
        : { kind: 'full' },
    );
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
        <button type="button" className={`${dex.chip} ${dex.chipOn}`} onClick={() => void send()}>
          Send to Box
        </button>
        <ExportButton content={pokemonContent(sheet)}>Export</ExportButton>
        <button type="button" className={dex.chip} onClick={() => void copyText()}>
          Copy as text
        </button>
      </div>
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
