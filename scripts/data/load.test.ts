import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadDataset } from './load.ts';
import { FIXTURES, copyFixtures } from './testing.ts';

function editCharcadet(edit: (text: string) => string): string {
  const root = copyFixtures();
  const file = path.join(root, 'Pokedex', 'Charcadet.json');
  writeFileSync(file, edit(readFileSync(file, 'utf8')));
  return root;
}

describe('loadDataset', () => {
  it('loads every fixture record', () => {
    const d = loadDataset(FIXTURES);
    expect(d.pokemon).toHaveLength(11);
    expect(d.moves.length).toBeGreaterThan(0);
    expect(d.abilities.length).toBeGreaterThan(0);
    expect(d.items).toHaveLength(1);
    expect(d.natures).toHaveLength(1);
  });

  it('accepts unknown extra fields', () => {
    const root = editCharcadet((t) => t.replace('{', '{"NewField": 1,'));
    expect(() => loadDataset(root)).not.toThrow();
  });

  it('rejects a missing required field, naming the file', () => {
    const root = editCharcadet((t) => {
      const p = JSON.parse(t);
      delete p.BaseHP;
      return JSON.stringify(p);
    });
    expect(() => loadDataset(root)).toThrow(/Charcadet\.json/);
  });

  it('rejects malformed JSON, naming the file', () => {
    const root = editCharcadet((t) => t.slice(0, t.length / 2));
    expect(() => loadDataset(root)).toThrow(/Charcadet\.json/);
  });

  it('tolerates a BOM', () => {
    const root = editCharcadet((t) => '\uFEFF' + t);
    expect(() => loadDataset(root)).not.toThrow();
  });
});
