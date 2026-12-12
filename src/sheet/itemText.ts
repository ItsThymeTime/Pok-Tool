import { normalizeName } from '../data/normalize';
import type { ItemRecord } from '../data/records';
import { byId } from '../dex/lookups';
import type { HeldItem } from '../game/pokemonSheet';

/** A dataset item, or free text (the held item, and the trainer's pocket entries). */
export type ItemRef = HeldItem;

/** Text matching an item's name is that item; other text is kept as typed; blank is none. */
export function itemRefFromText(text: string, items: ItemRecord[]): ItemRef | null {
  if (text.trim() === '') return null;
  const match = items.find((i) => normalizeName(i.Name) === normalizeName(text));
  return match ? { kind: 'item', itemId: match._id } : { kind: 'text', text };
}

/** The name to show for an item reference ('' for none). */
export function itemRefText(ref: ItemRef | null, items: ItemRecord[]): string {
  if (!ref) return '';
  if (ref.kind === 'text') return ref.text;
  return byId(items).get(ref.itemId)?.Name ?? ref.itemId;
}
