import type { PokemonSheet, Slot } from '../game/pokemonSheet';
import { BOX_COUNT, BOX_SLOTS, PARTY_SIZE } from '../rules';

function slotKey(slot: Slot): string {
  return slot.area === 'party' ? `party:${slot.index}` : `box:${slot.box}:${slot.index}`;
}

function* allSlots(): Generator<Slot> {
  for (let index = 0; index < PARTY_SIZE; index++) yield { area: 'party', index };
  for (let box = 0; box < BOX_COUNT; box++) {
    for (let index = 0; index < BOX_SLOTS; index++) yield { area: 'box', box, index };
  }
}

/** The first empty slot: the party in order, then each box in order. Null when all are full. */
export function firstFreeSlot(pokemon: PokemonSheet[]): Slot | null {
  const taken = new Set(pokemon.map((p) => slotKey(p.slot)));
  for (const slot of allSlots()) {
    if (!taken.has(slotKey(slot))) return slot;
  }
  return null;
}

/** A box's name: the player's name for it, or 'Box 1', 'Box 2'… */
export function boxName(box: number, names?: readonly string[]): string {
  return names?.[box]?.trim() || `Box ${box + 1}`;
}

/** 'Party', or the box's name. */
export function slotLabel(slot: Slot, names?: readonly string[]): string {
  return slot.area === 'party' ? 'Party' : boxName(slot.box, names);
}

/** The party, in slot order. */
export function partyMembers(pokemon: readonly PokemonSheet[]): PokemonSheet[] {
  return pokemon.filter((p) => p.slot.area === 'party').sort((a, b) => a.slot.index - b.slot.index);
}

export type MoveResult =
  { ok: true; pokemon: PokemonSheet[] } | { ok: false; reason: 'party-full' };

function sameSlot(a: Slot, b: Slot): boolean {
  return slotKey(a) === slotKey(b);
}

/**
 * Moves a Pokémon to a slot. The party is always packed: a party target below
 * the party's length is that member (they swap); at or past it, the Pokémon
 * joins the end. A box target that's taken swaps the two; a party member that
 * leaves for an empty box slot closes the gap behind it. Only `slot` changes, and a
 * move that changes nothing returns the same list.
 */
export function movePokemonTo(pokemon: PokemonSheet[], uid: string, to: Slot): MoveResult {
  const mover = pokemon.find((p) => p.uid === uid);
  if (!mover) return { ok: true, pokemon };
  const from = mover.slot;
  const party = partyMembers(pokemon).map((p) => p.uid);
  const moved = new Map<string, Slot>();
  let partyTouched = false;

  if (to.area === 'party') {
    const occupant = party[to.index] as string | undefined;
    const at = party.indexOf(uid);
    if (occupant === uid) return { ok: true, pokemon };
    if (occupant !== undefined) {
      if (at >= 0) {
        party[at] = occupant;
      } else {
        moved.set(occupant, from);
      }
      party[to.index] = uid;
    } else if (at >= 0) {
      party.splice(at, 1);
      party.push(uid);
    } else {
      if (party.length >= PARTY_SIZE) return { ok: false, reason: 'party-full' };
      party.push(uid);
    }
    partyTouched = true;
  } else {
    if (sameSlot(from, to)) return { ok: true, pokemon };
    const occupant = pokemon.find((p) => sameSlot(p.slot, to));
    const at = party.indexOf(uid);
    if (at >= 0) {
      if (occupant) {
        party[at] = occupant.uid;
      } else {
        party.splice(at, 1);
      }
      partyTouched = true;
    } else if (occupant) {
      moved.set(occupant.uid, from);
    }
    moved.set(uid, to);
  }

  if (partyTouched) party.forEach((id, index) => moved.set(id, { area: 'party', index }));
  let changed = false;
  const next = pokemon.map((p) => {
    const slot = moved.get(p.uid);
    if (!slot || sameSlot(slot, p.slot)) return p;
    changed = true;
    return { ...p, slot };
  });
  return { ok: true, pokemon: changed ? next : pokemon };
}
