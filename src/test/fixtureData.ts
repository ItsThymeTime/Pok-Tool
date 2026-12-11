/**
 * Serve built data to app tests: build a dataset into a temp folder, then stub
 * `fetch` so `/…/data/<file>` reads from it.
 */
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeAll, beforeEach, vi } from 'vitest';
import { copyFixtures } from '../../scripts/data/testing.ts';
import { buildData } from '../../scripts/data/write.ts';
import { clearDataCache } from '../data/client';

const REAL_DATASET = path.resolve(import.meta.dirname, '../../Pokerole-Data/v3.0');
const REAL_BUILD_TIMEOUT_MS = 60_000;

let failures: number[] = [];

/** Make the next fetch fail once with this HTTP status. */
export function failNextFetch(status = 500): void {
  failures.push(status);
}

function serve(getDir: () => string): void {
  beforeEach(() => {
    vi.stubGlobal('fetch', async (url: string | URL) => {
      const failure = failures.shift();
      if (failure !== undefined) return new Response('', { status: failure });
      const rel = decodeURIComponent(String(url).split('/data/')[1] ?? '');
      const file = path.join(getDir(), rel);
      if (!rel || !existsSync(file)) return new Response('', { status: 404 });
      return new Response(readFileSync(file, 'utf8'), { status: 200 });
    });
  });
  afterEach(() => {
    failures = [];
    clearDataCache();
    vi.unstubAllGlobals();
  });
}

function useBuiltData(datasetRoot: () => string, sha: string, timeout?: number) {
  const out = { outDir: '' };
  beforeAll(() => {
    out.outDir = path.join(mkdtempSync(path.join(tmpdir(), 'poketool-data-')), 'data');
    buildData({ datasetRoot: datasetRoot(), outDir: out.outDir, datasetSha: sha });
  }, timeout);
  serve(() => out.outDir);
  return out;
}

/** Serve the fixture dataset (scripts/data/__fixtures__), sprite sha `testsha`. */
export function useFixtureData(): { outDir: string } {
  return useBuiltData(copyFixtures, 'testsha');
}

/** Serve the real dataset (slow: builds all 1,200 Pokémon once per file). */
export function useRealData(): { outDir: string } {
  return useBuiltData(() => REAL_DATASET, 'realsha', REAL_BUILD_TIMEOUT_MS);
}
