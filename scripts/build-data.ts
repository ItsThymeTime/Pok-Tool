/** `npm run build:data`: build public/data/ from the Pokerole-Data submodule. */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { buildData } from './data/write.ts';

const datasetRoot = path.join('Pokerole-Data', 'v3.0');
const outDir = path.join('public', 'data');

try {
  const datasetSha = execFileSync('git', ['-C', 'Pokerole-Data', 'rev-parse', 'HEAD'], {
    encoding: 'utf8',
  }).trim();
  const { warnings, counts } = buildData({ datasetRoot, outDir, datasetSha });
  for (const w of warnings) console.warn(`warning: ${w.kind} "${w.ref}" (in ${w.from})`);
  const summary = Object.entries(counts)
    .map(([kind, n]) => `${n} ${kind}`)
    .join(', ');
  console.log(
    `Built ${summary} from Pokerole-Data@${datasetSha.slice(0, 7)} (${warnings.length} warnings)`,
  );
} catch (e) {
  console.error(`build-data failed: ${(e as Error).message}`);
  process.exit(1);
}
