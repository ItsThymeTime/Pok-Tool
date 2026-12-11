import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MoveRecord } from '../data/records';
import { movePools, rollMove, type MovePools } from './moveRoll';

const stats = {
  Strength: 3,
  Dexterity: 2,
  Athletic: 1,
  Channel: 2,
  Special: 4,
  Happiness: 2,
  Loyalty: 3,
};

function move(over: Partial<MoveRecord>): MoveRecord {
  return {
    Type: 'Normal',
    Power: 2,
    Accuracy1: 'Dexterity/Strength',
    Accuracy2: 'Athletic',
    Damage1: 'Strength',
    Damage2: '',
    Effect: '',
    Category: 'Physical',
    ...over,
  } as MoveRecord;
}
const tackle = move({});

afterEach(() => vi.restoreAllMocks());

describe('movePools', () => {
  it('Tackle picks the higher of Dexterity/Strength', () => {
    const p = movePools(tackle, stats, ['Normal'], 0);
    expect(p.accuracy).toBe(4);
    expect(p.damage).toBe(6);
    expect(p.stab).toBe(true);
    const q = movePools(tackle, stats, ['Ghost'], 0);
    expect(q.damage).toBe(5);
    expect(q.stab).toBe(false);
  });

  it('a choice overrides the default attribute', () => {
    expect(movePools(tackle, stats, ['Ghost'], 0, { accuracy: 'Dexterity' }).accuracy).toBe(3);
  });

  it('extra skill dice are added to accuracy only', () => {
    const p = movePools(tackle, stats, ['Ghost'], 2);
    expect(p.accuracy).toBe(6);
    expect(p.damage).toBe(5);
  });

  it('support moves have no damage pool', () => {
    const p = movePools(move({ Category: 'Support', Damage1: '', Power: 0 }), stats, ['Normal'], 0);
    expect(p.isSupport).toBe(true);
    expect(p.damage).toBeNull();
    expect(p.stab).toBe(false);
  });

  it('unknown sources give a hand roll', () => {
    expect(
      movePools(move({ Accuracy1: 'SameAsBaseMove' }), stats, ['Ghost'], 0).accuracy,
    ).toBeNull();
    expect(movePools(move({ Power: 'X' }), stats, ['Ghost'], 0).damage).toBeNull();
  });

  it('Happiness + Loyalty power', () => {
    const p = movePools(move({ Power: 'Happiness + Loyalty' }), stats, ['Ghost'], 0);
    expect(p.damage).toBe(3 + 5);
  });

  it('Damage2 Happiness adds Happiness', () => {
    expect(movePools(move({ Damage2: 'Happiness' }), stats, ['Ghost'], 0).damage).toBe(7);
  });

  it('an unknown Damage2 gives a hand roll', () => {
    expect(
      movePools(move({ Damage2: 'Missing happiness' }), stats, ['Ghost'], 0).damage,
    ).toBeNull();
  });

  it('extra skill dice need a skill part', () => {
    expect(movePools(move({ Accuracy2: '' }), stats, ['Ghost'], 2).accuracy).toBe(3);
  });

  it('an unknown option in a slash field gives a null pool', () => {
    const p = movePools(move({ Damage1: "Target'sStrength/Special" }), stats, ['Ghost'], 0);
    expect(p.damage).toBeNull();
  });

  it('high critical is read from the effect text', () => {
    expect(movePools(move({ Effect: 'High Critical.' }), stats, ['Ghost'], 0).highCritical).toBe(
      true,
    );
    expect(movePools(tackle, stats, ['Ghost'], 0).highCritical).toBe(false);
  });
});

function pools(over: Partial<MovePools> = {}): MovePools {
  return {
    accuracy: 4,
    accuracySources: {
      attribute: { options: ['Strength'], chosen: 'Strength', value: 3 },
      skill: null,
    },
    damage: 5,
    damageSource: null,
    stab: false,
    highCritical: false,
    isSupport: false,
    ...over,
  };
}

describe('rollMove', () => {
  it('a critical adds two damage dice', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const r = rollMove(pools(), 1, 1);
    expect(r.critical).toBe(true);
    expect(r.damage?.faces).toHaveLength(5 + 2 - 1);
  });

  it('high-critical needs only 2 over', () => {
    const faces = [6, 6, 6, 1];
    let i = 0;
    vi.spyOn(Math, 'random').mockImplementation(() => (faces[i++ % faces.length] - 0.5) / 6);
    expect(rollMove(pools({ highCritical: true }), 1, 0).critical).toBe(true);
    i = 0;
    expect(rollMove(pools(), 1, 0).critical).toBe(false);
  });

  it('a miss rolls no damage', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const r = rollMove(pools(), 1, 0);
    expect(r.hit).toBe(false);
    expect(r.damage).toBeNull();
    expect(r.damageDealt).toBeNull();
  });

  it("defense can't take the damage pool below 1 die", () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    expect(rollMove(pools({ damage: 2 }), 1, 9).damage?.faces).toHaveLength(1);
  });

  it('no successes still deals 1 damage', () => {
    const seq = [6, 1, 1, 1]; // accuracy: one success; damage dice all 1s
    let i = 0;
    vi.spyOn(Math, 'random').mockImplementation(() => ((i < seq.length ? seq[i++] : 1) - 0.5) / 6);
    const r = rollMove(pools({ accuracy: 4, damage: 3 }), 1, 0);
    expect(r.hit).toBe(true);
    expect(r.damage?.successes).toBe(0);
    expect(r.damageDealt).toBe(1);
  });

  it('refuses a hand-roll pool', () => {
    expect(() => rollMove(pools({ accuracy: null }), 1, 0)).toThrow();
  });
});
