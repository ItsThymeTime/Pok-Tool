import { describe, expect, it } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet, type Slot } from '../game/pokemonSheet';
import { createTrainer } from '../game/trainerSheet';
import { BOX_COUNT, PARTY_SIZE } from '../rules';
import { emptySave, type SaveData } from '../save/types';
import {
  exportText,
  fileName,
  parseExport,
  pokemonContent,
  saveContent,
  type ExportContent,
} from './file';

const snover = {
  _id: 'snover',
  Name: 'Snover',
  Ability1: 'Snow Warning',
  Ability2: '',
  HiddenAbility: '',
  EventAbilities: '',
} as unknown as PokemonRecord;

const NO_NAMES = { species: {}, moves: {}, abilities: {}, items: {}, natures: {} };
const AT = new Date(2026, 11, 16, 19, 30);

const sheet = (uid = 'u1', slot: Slot = { area: 'party', index: 0 }): PokemonSheet =>
  createSheet(snover, 'Starter', uid, slot);
const ash = () => ({ ...createTrainer(), name: 'Ash' });
const save = (changes: Partial<SaveData> = {}): SaveData => ({ ...emptySave(), ...changes });

const text = (content: ExportContent) => exportText(content, NO_NAMES, AT);
/** An exported file with one part changed, as if it were edited by hand. */
const edited = (content: ExportContent, changes: object) =>
  JSON.stringify({ ...JSON.parse(text(content)), ...changes });
const withSlots = (...slots: Slot[]) =>
  text({ kind: 'save', data: save({ pokemon: slots.map((s, i) => sheet(`u${i}`, s)) }) });

const DAMAGED = { ok: false, reason: 'damaged' };

describe('the export file', () => {
  it('each kind round-trips', () => {
    const contents: ExportContent[] = [
      pokemonContent({ ...sheet(), nickname: 'Frosty' }),
      { kind: 'trainer', data: ash() },
      saveContent(
        save({
          options: { defense: 'vitality-insight', lethalDamage: true },
          pokemon: [sheet('a'), sheet('b', { area: 'box', box: 1, index: 4 })],
          trainer: ash(),
          boxNames: ['', 'Ice'],
        }),
      ),
    ];
    for (const content of contents) {
      expect(parseExport(text(content))).toEqual({
        ok: true,
        content,
        exportedAt: AT.toISOString(),
      });
    }
  });

  it('is marked as a PokéTool file and carries the names', () => {
    const names = { ...NO_NAMES, species: { snover: 'Snover' } };
    expect(JSON.parse(exportText(pokemonContent(sheet()), names, AT))).toMatchObject({
      format: 'poketool',
      version: 1,
      kind: 'pokemon',
      names,
    });
  });

  it('a Pokémon is exported without its slot', () => {
    expect(JSON.parse(text(pokemonContent(sheet()))).data).not.toHaveProperty('slot');
  });

  it('a save is exported without its backup dates', () => {
    const content = saveContent(save({ backup: { changedAt: AT.toISOString() } }));
    expect(JSON.parse(text(content)).data).not.toHaveProperty('backup');
  });
});

describe('parseExport refuses', () => {
  it.each(['hello', 'null', '[]', '"poketool"', '{"format":"x"}'])(
    'a file that is not from PokéTool: %s',
    (other) => expect(parseExport(other)).toEqual({ ok: false, reason: 'not-poketool' }),
  );

  it('a file from a newer version', () => {
    const content = pokemonContent(sheet());
    expect(parseExport(edited(content, { version: 2 }))).toEqual({ ok: false, reason: 'newer' });
  });

  it('a file with a missing field, an unknown kind or no date', () => {
    const content = pokemonContent(sheet());
    expect(parseExport(edited(content, { data: { uid: 'u1' } }))).toEqual(DAMAGED);
    expect(parseExport(edited(content, { kind: 'box' }))).toEqual(DAMAGED);
    expect(parseExport(edited(content, { version: 'one' }))).toEqual(DAMAGED);
    expect(parseExport(edited(content, { exportedAt: 'yesterday' }))).toEqual(DAMAGED);
  });

  it('a save with a shared slot', () => {
    const slot: Slot = { area: 'box', box: 0, index: 3 };
    expect(parseExport(withSlots(slot, slot))).toEqual(DAMAGED);
  });

  it('a save with a shared uid', () => {
    const pokemon = [sheet('same'), sheet('same', { area: 'party', index: 1 })];
    expect(parseExport(text({ kind: 'save', data: save({ pokemon }) }))).toEqual(DAMAGED);
  });

  it.each<Slot>([
    { area: 'box', box: BOX_COUNT, index: 0 },
    { area: 'box', box: 0, index: -1 },
    { area: 'box', box: 0, index: 0.5 },
    { area: 'party', index: PARTY_SIZE },
  ])('a save with a slot that does not exist: %j', (slot) => {
    expect(parseExport(withSlots(slot))).toEqual(DAMAGED);
  });
});

describe('parseExport accepts', () => {
  it('a save whose party has gaps', () => {
    const file = withSlots({ area: 'party', index: 0 }, { area: 'party', index: 3 });
    expect(parseExport(file).ok).toBe(true);
  });

  it.each([
    ['https://example.com/a.png', null],
    ['data:text/html,hi', null],
    ['data:image/jpeg;base64,AAA', 'data:image/jpeg;base64,AAA'],
  ])('a trainer picture only when it is image data: %s', (picture, kept) => {
    const trainer = { ...ash(), picture };
    expect(parseExport(text({ kind: 'trainer', data: trainer }))).toMatchObject({
      content: { data: { picture: kept } },
    });
    expect(parseExport(text({ kind: 'save', data: save({ trainer }) }))).toMatchObject({
      content: { data: { trainer: { picture: kept } } },
    });
  });
});

describe('fileName', () => {
  it('says what is inside, and the date', () => {
    expect(fileName(pokemonContent({ ...sheet(), nickname: 'Flabébé' }), AT)).toBe(
      'poketool-flabebe-2026-12-16.json',
    );
    expect(fileName({ kind: 'trainer', data: ash() }, AT)).toBe(
      'poketool-trainer-ash-2026-12-16.json',
    );
    expect(fileName(saveContent(save()), AT)).toBe('poketool-save-2026-12-16.json');
  });

  it('falls back when a name has no letters it can use', () => {
    expect(fileName(pokemonContent({ ...sheet(), nickname: 'ピカ' }), AT)).toBe(
      'poketool-snover-2026-12-16.json',
    );
    expect(fileName({ kind: 'trainer', data: createTrainer() }, AT)).toBe(
      'poketool-trainer-2026-12-16.json',
    );
  });
});
