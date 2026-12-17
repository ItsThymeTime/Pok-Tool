/** The export file: what's in it, and reading one back. */
import { z } from 'zod';
import { normalizeName } from '../data/normalize';
import type { PokemonSheet, Slot } from '../game/pokemonSheet';
import type { TrainerSheet } from '../game/trainerSheet';
import { BOX_COUNT, BOX_SLOTS, PARTY_SIZE } from '../rules';
import { saveSchema, sheetSchema, trainerSchema, type SaveData } from '../save/types';
import type { ExportNames } from './names';

const FORMAT = 'poketool';
/** Bump when the file changes shape, and convert older files in parseExport. */
const VERSION = 1;

/** A Pokémon outside any party or box. */
export type PortablePokemon = Omit<PokemonSheet, 'slot'>;

export type ExportContent =
  | { kind: 'pokemon'; data: PortablePokemon }
  | { kind: 'trainer'; data: TrainerSheet }
  | { kind: 'save'; data: SaveData };

export type ParseResult =
  | { ok: true; content: ExportContent; exportedAt: string }
  | { ok: false; reason: 'not-poketool' | 'newer' | 'damaged' };

/** Why a file was refused, in the player's words. */
export const REFUSED: Record<Extract<ParseResult, { ok: false }>['reason'], string> = {
  'not-poketool': "That isn't a PokéTool file.",
  newer:
    'That file is from a newer version of PokéTool. Reload the page to update, then try again.',
  damaged: 'That file is damaged, so nothing was imported.',
};

export function pokemonContent(sheet: PokemonSheet): ExportContent {
  const { slot: _, ...data } = sheet;
  return { kind: 'pokemon', data };
}

/** The full save. Its backup dates are about this browser, so they stay here. */
export function saveContent(save: SaveData): ExportContent {
  const { backup: _, ...data } = save;
  return { kind: 'save', data };
}

export function exportText(content: ExportContent, names: ExportNames, at: Date): string {
  const file = {
    format: FORMAT,
    version: VERSION,
    kind: content.kind,
    exportedAt: at.toISOString(),
    data: content.data,
    names,
  };
  return JSON.stringify(file, null, 2);
}

/** Only image data: a file from someone else mustn't make the app load from the internet. */
function safePicture(trainer: TrainerSheet): TrainerSheet {
  return trainer.picture?.startsWith('data:image/') ? trainer : { ...trainer, picture: null };
}

function slotExists(slot: Slot): boolean {
  const within = (n: number, count: number) => Number.isInteger(n) && n >= 0 && n < count;
  return slot.area === 'party'
    ? within(slot.index, PARTY_SIZE)
    : within(slot.box, BOX_COUNT) && within(slot.index, BOX_SLOTS);
}

/** Every Pokémon has its own uid and its own slot, and the slot exists. */
function placesAreSound({ pokemon }: SaveData): boolean {
  const uids = new Set(pokemon.map((p) => p.uid));
  const slots = new Set(
    pokemon.map(({ slot }) => [slot.area === 'box' ? slot.box : slot.area, slot.index].join(':')),
  );
  return (
    uids.size === pokemon.length &&
    slots.size === pokemon.length &&
    pokemon.every((p) => slotExists(p.slot))
  );
}

const contentSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('pokemon'),
    exportedAt: z.iso.datetime(),
    data: sheetSchema.omit({ slot: true }),
  }),
  z.object({
    kind: z.literal('trainer'),
    exportedAt: z.iso.datetime(),
    data: trainerSchema.transform(safePicture),
  }),
  z.object({
    kind: z.literal('save'),
    exportedAt: z.iso.datetime(),
    data: saveSchema
      .refine(placesAreSound)
      .transform((save) => (save.trainer ? { ...save, trainer: safePicture(save.trainer) } : save)),
  }),
]);

/** Reads an export file. A file is taken whole or refused; nothing is repaired. */
export function parseExport(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'not-poketool' };
  }
  const { format, version } = (raw ?? {}) as { format?: unknown; version?: unknown };
  if (format !== FORMAT) return { ok: false, reason: 'not-poketool' };
  if (typeof version === 'number' && version > VERSION) return { ok: false, reason: 'newer' };
  const parsed = contentSchema.safeParse(raw);
  if (version !== VERSION || !parsed.success) return { ok: false, reason: 'damaged' };
  const { exportedAt, ...content } = parsed.data;
  return { ok: true, content, exportedAt };
}

/** Lowercase letters and digits joined by dashes; '' when a name has none. */
function slug(name: string): string {
  return normalizeName(name)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function label(content: ExportContent): string[] {
  switch (content.kind) {
    case 'pokemon':
      return [slug(content.data.nickname) || slug(content.data.speciesName) || 'pokemon'];
    case 'trainer':
      return ['trainer', slug(content.data.name)];
    case 'save':
      return ['save'];
  }
}

/** For example `poketool-frosty-2026-12-16.json`, with the player's own date. */
export function fileName(content: ExportContent, at: Date): string {
  return datedFileName(label(content), at);
}

/** `poketool-<label parts>-<date>.json`, with the player's own date; empty parts are left out. */
export function datedFileName(labels: string[], at: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  const date = [at.getFullYear(), two(at.getMonth() + 1), two(at.getDate())].join('-');
  return `${[FORMAT, ...labels, date].filter((part) => part !== '').join('-')}.json`;
}
