import { expect, it } from 'vitest';
import { normalizeName } from './normalize.ts';

it('normalizes case', () => expect(normalizeName('FIre Blast')).toBe(normalizeName('Fire Blast')));

it('normalizes accents', () => expect(normalizeName('Flabebe')).toBe(normalizeName('Flabébé')));

it('trims and collapses whitespace', () =>
  expect(normalizeName('  Fire   Blast ')).toBe(normalizeName('Fire Blast')));
