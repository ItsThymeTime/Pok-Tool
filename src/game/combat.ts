/** The per-round action counter (corebook p.57). */
import { MAX_ACTIONS_PER_ROUND } from '../rules';
import type { CombatState } from './pokemonSheet';

export type ActionKey = `move:${string}` | 'evasion' | 'clash';

/** The nth action of a round needs n successes. */
export function requiredSuccesses(c: CombatState): number {
  return c.actionsUsed + 1;
}

export function canUse(c: CombatState, key: ActionKey): boolean {
  return !c.used.includes(key) && c.actionsUsed < MAX_ACTIONS_PER_ROUND;
}

export function useAction(c: CombatState, key: ActionKey): CombatState {
  if (!canUse(c, key)) throw new Error(`Can't use ${key} again this round`);
  return { ...c, actionsUsed: c.actionsUsed + 1, used: [...c.used, key] };
}

/** A new round clears the actions but not the battle bond flag. */
export function newRound(c: CombatState): CombatState {
  return { ...c, actionsUsed: 0, used: [] };
}

export function newBattle(c: CombatState): CombatState {
  return { ...newRound(c), battleBondUsed: false };
}
