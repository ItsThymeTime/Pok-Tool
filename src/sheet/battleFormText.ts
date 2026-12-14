import type { FormLock } from '../game/battleForms';
import { BATTLE_BOND_TRANSFORM_LEVEL, MEGA_WILL_COST } from '../rules';

export const BATTLE_BOND_MESSAGE =
  'Battle Bond! Fully healed. It stays conscious at 0 HP until the end of the Round.';

/** What a locked battle-form switch is missing. */
export function lockText(lock: FormLock, moveName: (id: string) => string): string {
  switch (lock.reason) {
    case 'item':
      return `Needs ${lock.itemName} held`;
    case 'move':
      return `Needs to know ${moveName(lock.moveId)}`;
    case 'no-key-stone':
      return 'Needs a trainer with a Key Stone';
    case 'no-charges':
      return 'No Mega charges left';
    case 'no-will':
      return `Needs ${MEGA_WILL_COST} Will`;
    case 'bond-level':
      return `Needs Battle Bond level ${BATTLE_BOND_TRANSFORM_LEVEL}`;
    case 'bond-used':
      return 'Battle Bond already used this battle';
  }
}
