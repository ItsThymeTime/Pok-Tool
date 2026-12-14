import type { DragEvent } from 'react';
import type { PokemonSheet, Slot } from '../game/pokemonSheet';

/** What the party and the grid do when a slot is tapped or dropped on. */
export interface SlotActions {
  /** The selected Pokémon's uid. */
  selected: string | null;
  /** A slot was tapped; `occupant` is the Pokémon in it. */
  tap(slot: Slot, occupant: PokemonSheet | undefined): void;
  /** A Pokémon was dropped on a slot. */
  drop(uid: string, slot: Slot): void;
}

const DRAG_TYPE = 'text/plain';

/** Lets a drop happen on this element, and sends the dragged uid to `drop`. */
export function dropTarget(actions: SlotActions, slot: Slot) {
  return {
    onDragOver: (e: DragEvent) => e.preventDefault(),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const uid = e.dataTransfer.getData(DRAG_TYPE);
      if (uid) actions.drop(uid, slot);
    },
  };
}

/** The props for a slot's button: tap, drop, and (with a Pokémon in it) select state and drag. */
export function slotButton(actions: SlotActions, slot: Slot, occupant: PokemonSheet | undefined) {
  return {
    type: 'button' as const,
    onClick: () => actions.tap(slot, occupant),
    ...dropTarget(actions, slot),
    ...(occupant && {
      'aria-pressed': actions.selected === occupant.uid,
      draggable: true,
      onDragStart: (e: DragEvent) => e.dataTransfer.setData(DRAG_TYPE, occupant.uid),
    }),
  };
}
