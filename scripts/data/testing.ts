// Test helpers shared by the data build tests.
import { cpSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

export const FIXTURES = path.join(import.meta.dirname, '__fixtures__', 'v3.0');

/** Copy the fixture dataset to a fresh temp folder and return its path. */
export function copyFixtures(): string {
  const dir = path.join(mkdtempSync(path.join(tmpdir(), 'poketool-')), 'v3.0');
  cpSync(FIXTURES, dir, { recursive: true });
  return dir;
}
