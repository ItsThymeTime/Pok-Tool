import { describe, expect, it } from 'vitest';
import {
  changeTrainerAttribute,
  createTrainer,
  deriveTrainer,
  openPotion,
  rankedPastTrainer,
  rechargeKeyStone,
  setMoney,
  stepKeyStone,
  stepOpenPotion,
  stepPocketQuantity,
  stepTrainerTrack,
  type ChangeResult,
  type TrainerSheet,
} from './trainerSheet';

function ok(result: ChangeResult<TrainerSheet>): TrainerSheet {
  if (!result.ok) throw new Error(`refused: ${result.reason}`);
  return result.sheet;
}

describe('trainer sheet', () => {
  it('a new trainer starts with the defaults', () => {
    const t = createTrainer();
    expect(t.rank).toBe('Rookie');
    expect(t.age).toBe('Teen');
    expect(t.money).toBe(2000);
    expect(t.keyStone).toEqual({ owned: false, charges: 10 });
    expect(t.openPotion).toBeNull();
    expect(t.picture).toBeNull();
    expect(t.keyItems).toEqual([]);
    expect(t).not.toHaveProperty('league');
    expect(t).not.toHaveProperty('concept');
  });

  it('a new Rookie Teen has HP 5, Will 4 and 4 attribute points', () => {
    const d = deriveTrainer(createTrainer());
    expect(d.maxHp).toBe(5);
    expect(d.currentHp).toBe(5);
    expect(d.maxWill).toBe(4);
    expect(d.budgets.attributes.total).toBe(4);
    expect(d.budgets.social.total).toBe(4);
    expect(d.budgets.skills.total).toBe(10);
    expect(d.skillLimit).toBe(2);
    expect(d.extraSkillDice).toBe(0);
  });

  it('a Master gets +3 HP, +3 Will and 2 extra skill dice', () => {
    const d = deriveTrainer({ ...createTrainer(), rank: 'Master' });
    expect(d.maxHp).toBe(8);
    expect(d.maxWill).toBe(7);
    expect(d.extraSkillDice).toBe(2);
  });

  it('a Champion can raise an attribute to 7', () => {
    expect(deriveTrainer({ ...createTrainer(), rank: 'Champion' }).attributeCap).toBe(7);
    expect(deriveTrainer(createTrainer()).attributeCap).toBe(5);
  });

  it('spending past the attribute budget is refused', () => {
    let t = createTrainer();
    for (let i = 0; i < 4; i++) t = ok(changeTrainerAttribute(t, 'Strength', 1));
    expect(deriveTrainer(t).attributes.Strength).toBe(5);
    expect(changeTrainerAttribute(t, 'Dexterity', 1)).toEqual({ ok: false, reason: 'no-points' });
  });

  it('an attribute stops at its cap', () => {
    const t: TrainerSheet = { ...createTrainer(), age: 'Adult', rank: 'Expert' };
    let s = t;
    for (let i = 0; i < 4; i++) s = ok(changeTrainerAttribute(s, 'Strength', 1));
    expect(changeTrainerAttribute(s, 'Strength', 1)).toEqual({ ok: false, reason: 'at-limit' });
  });

  it('a lower age keeps points and blocks +', () => {
    const adult: TrainerSheet = {
      ...createTrainer(),
      age: 'Adult',
      attributePoints: { Strength: 4, Dexterity: 4, Vitality: 0, Insight: 0 },
    };
    const child = { ...adult, age: 'Child' as const };
    expect(deriveTrainer(child).budgets.attributes.left).toBe(-6);
    expect(changeTrainerAttribute(child, 'Insight', 1)).toEqual({ ok: false, reason: 'no-points' });
    expect(ok(changeTrainerAttribute(child, 'Strength', -1)).attributePoints.Strength).toBe(3);
    expect(child.attributePoints).toEqual(adult.attributePoints);
  });

  it('current HP never goes below 0 when max HP drops', () => {
    const hurt: TrainerSheet = {
      ...createTrainer(),
      attributePoints: { Strength: 0, Dexterity: 0, Vitality: 1, Insight: 0 },
      damage: 6,
    };
    expect(deriveTrainer(hurt).maxHp).toBe(6);
    const lowered = { ...hurt, attributePoints: { ...hurt.attributePoints, Vitality: 0 } };
    expect(deriveTrainer(lowered).currentHp).toBe(0);
    expect(stepTrainerTrack(lowered, 'damage', -1).damage).toBe(4);
  });

  it('damage and Will spent stay between 0 and the max', () => {
    const t = createTrainer();
    expect(stepTrainerTrack(t, 'damage', -1).damage).toBe(0);
    expect(stepTrainerTrack({ ...t, willSpent: 4 }, 'willSpent', 1).willSpent).toBe(4);
  });

  it("money can't go negative", () => {
    const t = createTrainer();
    expect(setMoney(t, -5).money).toBe(0);
    expect(setMoney(t, 12.7).money).toBe(12);
  });

  it('opening a potion takes one from its count and fills the open bottle', () => {
    const t: TrainerSheet = {
      ...createTrainer(),
      potions: { potion: 2, 'super-potion': 0, 'hyper-potion': 0 },
    };
    const opened = ok(openPotion(t, 'potion', 2));
    expect(opened.potions.potion).toBe(1);
    expect(opened.openPotion).toEqual({ potionId: 'potion', unitsLeft: 2 });
    expect(openPotion(t, 'super-potion', 4)).toEqual({ ok: false, reason: 'at-minimum' });
  });

  it('the open potion steps between 0 and its units', () => {
    const t: TrainerSheet = {
      ...createTrainer(),
      openPotion: { potionId: 'super-potion', unitsLeft: 4 },
    };
    expect(stepOpenPotion(t, 1, 4)).toEqual({ ok: false, reason: 'at-limit' });
    const used = ok(stepOpenPotion(t, -1, 4));
    expect(used.openPotion?.unitsLeft).toBe(3);
    const empty = { ...t, openPotion: { potionId: 'super-potion' as const, unitsLeft: 0 } };
    expect(stepOpenPotion(empty, -1, 4)).toEqual({ ok: false, reason: 'at-minimum' });
    expect(stepOpenPotion(createTrainer(), -1, 4)).toEqual({ ok: false, reason: 'at-minimum' });
  });

  it('Key Stone charges stay between 0 and 10, and Recharge refills them', () => {
    const full = createTrainer();
    expect(stepKeyStone(full, 1)).toEqual({ ok: false, reason: 'at-limit' });
    const empty = { ...full, keyStone: { owned: true, charges: 0 } };
    expect(stepKeyStone(empty, -1)).toEqual({ ok: false, reason: 'at-minimum' });
    expect(ok(stepKeyStone(full, -1)).keyStone.charges).toBe(9);
    expect(rechargeKeyStone(empty).keyStone).toEqual({ owned: true, charges: 10 });
  });

  it("a pocket entry's quantity can't go below 1", () => {
    const t: TrainerSheet = {
      ...createTrainer(),
      bigPocket: [{ item: { kind: 'text', text: 'Rope' }, quantity: 1 }],
    };
    expect(stepPocketQuantity(t, 'bigPocket', 0, -1)).toEqual({ ok: false, reason: 'at-minimum' });
    expect(ok(stepPocketQuantity(t, 'bigPocket', 0, 1)).bigPocket[0].quantity).toBe(2);
  });
});

describe('3b-2 trainer fields', () => {
  it('a new trainer has no Battle Bond lead', () =>
    expect(createTrainer().battleBondLead).toBeNull());

  it('rankedPastTrainer', () => {
    const rookie = createTrainer();
    expect(rankedPastTrainer('Ace', rookie)).toBe(true);
    expect(rankedPastTrainer('Rookie', rookie)).toBe(false);
    expect(rankedPastTrainer('Starter', rookie)).toBe(false);
    expect(rankedPastTrainer('Champion', undefined)).toBe(false);
  });
});
