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

/** 'Party', or 'Box 1', 'Box 2'… */
export function slotLabel(slot: Slot): string {
  return slot.area === 'party' ? 'Party' : `Box ${slot.box + 1}`;
}

/** The party, in slot order. */
export function partyMembers(pokemon: readonly PokemonSheet[]): PokemonSheet[] {
  return pokemon.filter((p) => p.slot.area === 'party').sort((a, b) => a.slot.index - b.slot.index);
}
