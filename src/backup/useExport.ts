import { useCallback } from 'react';
import { loadAbilities, loadItems, loadMoves, loadNatures, loadPokemonIndex } from '../data/client';
import { useSave } from '../save/SaveContext';
import { files } from './download';
import { exportText, fileName, type ExportContent } from './file';
import { collectNames, type NamedDataset, type NamedRecord } from './names';

/** A data file's records, or none when it can't be loaded: the export matters more than names. */
async function orNone(load: Promise<NamedRecord[]>): Promise<NamedRecord[]> {
  try {
    return await load;
  } catch {
    return [];
  }
}

async function loadNamed(): Promise<NamedDataset> {
  const index = loadPokemonIndex().then((all) =>
    all.map((p): NamedRecord => ({ _id: p.id, Name: p.name })),
  );
  const [species, moves, abilities, items, natures] = await Promise.all([
    orNone(index),
    orNone(loadMoves()),
    orNone(loadAbilities()),
    orNone(loadItems()),
    orNone(loadNatures()),
  ]);
  return { species, moves, abilities, items, natures };
}

/** Downloads an export file. A full save also counts as a backup. */
export function useExport(): (content: ExportContent) => Promise<void> {
  const { markExported } = useSave();
  return useCallback(
    async (content) => {
      const names = collectNames(content, await loadNamed());
      const at = new Date();
      files.download(fileName(content, at), exportText(content, names, at));
      if (content.kind === 'save') markExported(at.toISOString());
    },
    [markExported],
  );
}
