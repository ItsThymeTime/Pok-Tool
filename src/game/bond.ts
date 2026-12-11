import { BATTLE_BOND_LEVELS } from '../rules';

/** The highest Battle Bond level whose Happiness and Loyalty minimums are both met, or 0. */
export function battleBondLevel(happiness: number, loyalty: number): number {
  let best = 0;
  for (const b of BATTLE_BOND_LEVELS) {
    if (happiness >= b.happiness && loyalty >= b.loyalty && b.level > best) best = b.level;
  }
  return best;
}
