import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { BuildWarning } from '../../src/data/types.ts';
import { buildEvolutionFamilies } from './evolutions.ts';
import { buildAbilityHolders, buildMoveLearners, buildSummaries, fileSlug } from './indexes.ts';
import { loadDataset } from './load.ts';
import { rollTags } from './moveTags.ts';

export interface BuildOptions {
  /** The dataset's v3.0 folder. */
  datasetRoot: string;
  /** Output folder; cleared before writing. */
  outDir: string;
  /** Dataset commit, recorded in meta.json and used to pin sprite URLs. */
  datasetSha: string;
}

function writeJson(dir: string, file: string, data: unknown): void {
  writeFileSync(path.join(dir, file), JSON.stringify(data));
}

/** Load, validate and index the dataset, writing the app's data files. Throws DatasetError on bad data. */
export function buildData({ datasetRoot, outDir, datasetSha }: BuildOptions): {
  warnings: BuildWarning[];
  counts: Record<string, number>;
} {
  const d = loadDataset(datasetRoot);
  const summaries = buildSummaries(d);
  const { learners, warnings: moveWarnings } = buildMoveLearners(d);
  const { holders, warnings: abilityWarnings } = buildAbilityHolders(d);
  const { families, familyOf, warnings: evolutionWarnings } = buildEvolutionFamilies(d);
  const warnings = [...moveWarnings, ...abilityWarnings, ...evolutionWarnings];

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(path.join(outDir, 'pokemon'), { recursive: true });

  for (const p of d.pokemon) {
    writeJson(outDir, path.join('pokemon', `${fileSlug(p._id)}.json`), {
      ...p,
      familyId: familyOf[p._id],
    });
  }
  // Attributes / AddedEffects are Foundry-only (DDL.md), except the tags move rolls use.
  const moves = d.moves.map(({ Attributes, AddedEffects, ...move }) => {
    const tags = rollTags(Attributes);
    return tags ? { ...move, Attributes: tags } : move;
  });

  writeJson(outDir, 'pokemon-index.json', summaries);
  writeJson(outDir, 'moves.json', moves);
  writeJson(outDir, 'abilities.json', d.abilities);
  writeJson(outDir, 'items.json', d.items);
  writeJson(outDir, 'natures.json', d.natures);
  writeJson(outDir, 'move-learners.json', learners);
  writeJson(outDir, 'ability-holders.json', holders);
  writeJson(outDir, 'evolutions.json', { families, familyOf });
  const counts = {
    pokemon: d.pokemon.length,
    moves: d.moves.length,
    abilities: d.abilities.length,
    items: d.items.length,
    natures: d.natures.length,
  };
  writeJson(outDir, 'meta.json', {
    datasetSha,
    builtAt: new Date().toISOString(),
    counts,
    warnings,
  });
  return { warnings, counts };
}
