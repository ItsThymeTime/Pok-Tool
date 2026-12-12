import { use } from 'react';
import { loadMoves } from '../data/client';
import type { MoveRecord } from '../data/records';
import { byId } from '../dex/lookups';
import { movePools, sheetStats, type MovePools } from '../game/moveRoll';
import type { KnownMove } from '../game/pokemonSheet';
import type { SheetView } from './useSheet';

/** A known move with its record and pools; `move` is undefined when it left the dataset. */
export interface KnownMoveView {
  known: KnownMove;
  move: MoveRecord | undefined;
  pools: MovePools | null;
}

/** The sheet's known moves, in order, with the pools worked out from its current numbers. */
export function useKnownMoves({ sheet, species, derived }: SheetView): {
  moves: MoveRecord[];
  known: KnownMoveView[];
} {
  const moves = use(loadMoves());
  const ids = byId(moves);
  const stats = sheetStats(sheet, derived);
  const types = [species.Type1, species.Type2].filter((t) => t !== '');
  const known = sheet.moves.map((km) => {
    const move = ids.get(km.moveId);
    const pools = move ? movePools(move, stats, types, derived.extraSkillDice, km.choice) : null;
    return { known: km, move, pools };
  });
  return { moves, known };
}
