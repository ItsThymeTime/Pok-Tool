import { describe, expect, it } from 'vitest';
import type { CombatState } from './pokemonSheet';
import { canUse, newBattle, newRound, requiredSuccesses, useAction } from './combat';

const fresh: CombatState = { actionsUsed: 0, used: [], battleBondUsed: false };

describe('combat counter', () => {
  it('the nth action needs n successes', () => {
    let c = fresh;
    expect(requiredSuccesses(c)).toBe(1);
    c = useAction(c, 'move:tackle');
    expect(requiredSuccesses(c)).toBe(2);
    c = useAction(c, 'evasion');
    expect(requiredSuccesses(c)).toBe(3);
  });

  it('useAction refuses a used key and a 6th action', () => {
    let c = fresh;
    c = useAction(c, 'move:tackle');
    expect(canUse(c, 'move:tackle')).toBe(false);
    expect(() => useAction(c, 'move:tackle')).toThrow();
    c = useAction(c, 'move:a');
    c = useAction(c, 'move:b');
    c = useAction(c, 'evasion');
    c = useAction(c, 'clash');
    expect(c.actionsUsed).toBe(5);
    expect(canUse(c, 'move:c')).toBe(false);
    expect(() => useAction(c, 'move:c')).toThrow();
  });

  it('newRound clears actions but keeps the battle bond flag', () => {
    const c = newRound({ actionsUsed: 3, used: ['evasion'], battleBondUsed: true });
    expect(c).toEqual({ actionsUsed: 0, used: [], battleBondUsed: true });
  });

  it('newBattle also clears the battle bond flag', () => {
    const c = newBattle({ actionsUsed: 3, used: ['evasion'], battleBondUsed: true });
    expect(c).toEqual({ actionsUsed: 0, used: [], battleBondUsed: false });
  });
});
