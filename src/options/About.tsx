import { use } from 'react';
import { DATASET_REPO, loadMeta } from '../data/client';
import { Panel } from '../dex/components/Panel';
import styles from './options.module.css';

/** How many characters of the dataset's commit to show. */
const SHORT_SHA_LENGTH = 7;

/** What the dataset holds, in this order; a count the build didn't record is left out. */
const COUNTED = [
  ['pokemon', 'Pokémon'],
  ['moves', 'moves'],
  ['abilities', 'abilities'],
  ['items', 'items'],
  ['natures', 'natures'],
] as const;

/** "1,200 Pokémon, 892 moves and 25 natures". */
function countsText(counts: Record<string, number>): string {
  const parts = COUNTED.filter(([key]) => counts[key] !== undefined).map(
    ([key, label]) => `${counts[key].toLocaleString()} ${label}`,
  );
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts.join('');
}

/** Credits, and which version of the dataset this build of PokéTool uses. */
export function About() {
  const meta = use(loadMeta());
  const sha = meta.datasetSha;
  const counts = countsText(meta.counts);
  return (
    <Panel title="About">
      <div className={styles.about}>
        <p>
          PokéTool is an unofficial, fan-made helper for playing Pokérole 3.0.
          <br />
          The tool includes a Pokédex, Pokémon and trainer sheets, a dice roller, and GM tools to
          generate Pokémon.
        </p>
        <p>
          The Pokédex data and sprites come from the community{' '}
          <a href={DATASET_REPO} target="_blank" rel="noreferrer">
            Pokérole Dataset
          </a>
          , maintained by Willowlark and its contributors. The sprites are the corebook&apos;s art.
        </p>
        <p>
          Data version:{' '}
          <a href={`${DATASET_REPO}/tree/${sha}`} target="_blank" rel="noreferrer">
            {sha.slice(0, SHORT_SHA_LENGTH)}
          </a>
          , built {new Date(meta.builtAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}
          {counts && `, with ${counts}`}.
        </p>
        <p>Pokémon is © Nintendo, Creatures Inc. and GAME FREAK inc.</p>
      </div>
    </Panel>
  );
}
