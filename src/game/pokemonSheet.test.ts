import { describe, expect, it } from 'vitest';
import type { PokemonRecord } from '../data/records';
import {
  changeAttribute,
  changeExtraSkill,
  changeSkill,
  clampTrack,
  createSheet,
  deriveSheet,
  speciesAbilities,
  stepTrack,
  type ChangeResult,
  type PokemonSheet,
} from './pokemonSheet';

const snover = {
  _id: 'snover',
  Name: 'Snover',
  Type1: 'Grass',
  Type2: 'Ice',
  BaseHP: 3,
  Strength: 2,
  MaxStrength: 4,
  Dexterity: 1,
  MaxDexterity: 3,
  Vitality: 2,
  MaxVitality: 4,
  Special: 2,
  MaxSpecial: 4,
  Insight: 2,
  MaxInsight: 4,
  Ability1: 'Snow Warning',
  Ability2: '',
  HiddenAbility: 'Soundproof',
  EventAbilities: ' A , ,B',
  familyId: 'snover',
} as unknown as PokemonRecord;

const slot = { area: 'party', index: 0 } as const;
const make = (rank: PokemonSheet['rank'] = 'Rookie') => createSheet(snover, rank, 'u1', slot);
const ok = (r: ChangeResult): PokemonSheet => {
  if (!r.ok) throw new Error(r.reason);
  return r.sheet;
};

describe('pokemon sheet', () => {
  it('lists abilities in order, trimmed', () => {
    expect(speciesAbilities(snover)).toEqual(['Snow Warning', 'Soundproof', 'A', 'B']);
  });

  it('createSheet starts from the species', () => {
    const s = make();
    expect(s.ability).toBe('Snow Warning');
    expect(s.speciesName).toBe('Snover');
    expect([s.happiness, s.loyalty]).toEqual([2, 2]);
    expect(Object.values(s.attributePoints).every((v) => v === 0)).toBe(true);
    expect(Object.values(s.socialPoints).every((v) => v === 0)).toBe(true);
    expect(Object.values(s.skills).every((v) => v === 0)).toBe(true);
    expect(s.combat).toEqual({ actionsUsed: 0, used: [], battleBondUsed: false });
  });

  it('derived numbers for a Rookie Snover', () => {
    const d = deriveSheet(make(), snover, 'vitality-both');
    expect(d.maxHp).toBe(5);
    expect(d.maxWill).toBe(5);
    expect(d.initiative).toBe(1);
    expect(d.defense).toBe(2);
    expect(d.specialDefense).toBe(2);
    expect(deriveSheet(make(), snover, 'vitality-insight').specialDefense).toBe(2);
    expect(d.maxMoves).toBe(5);
    expect(d.budgets.attributes).toEqual({ total: 2, spent: 0, left: 2 });
  });

  it('option 2 uses Insight for Sp.Def', () => {
    const s = ok(changeAttribute(make(), snover, 'Insight', 1));
    const d = deriveSheet(s, snover, 'vitality-insight');
    expect(d.specialDefense).toBe(3);
    expect(d.defense).toBe(2);
  });

  it('Master adds 3 to HP, Will, initiative and defenses, and 2 skill dice', () => {
    const r = deriveSheet(make('Rookie'), snover, 'vitality-both');
    const m = deriveSheet(make('Master'), snover, 'vitality-both');
    expect(m.maxHp - r.maxHp).toBe(3);
    expect(m.maxWill - r.maxWill).toBe(3);
    expect(m.initiative - r.initiative).toBe(3);
    expect(m.defense - r.defense).toBe(3);
    expect(m.specialDefense - r.specialDefense).toBe(3);
    expect(m.extraSkillDice).toBe(2);
    expect(r.extraSkillDice).toBe(0);
  });

  it('Champion may go 2 over the attribute max', () => {
    expect(deriveSheet(make('Champion'), snover, 'vitality-both').attributeCaps.Strength).toBe(6);
    expect(deriveSheet(make('Ace'), snover, 'vitality-both').attributeCaps.Strength).toBe(4);
  });

  it('+ is refused when no points are left', () => {
    let s = make();
    s = ok(changeAttribute(s, snover, 'Strength', 1));
    s = ok(changeAttribute(s, snover, 'Strength', 1));
    expect(changeAttribute(s, snover, 'Strength', 1)).toEqual({ ok: false, reason: 'no-points' });
  });

  it('+ is refused at the cap', () => {
    let s = make('Champion');
    for (let i = 0; i < 4; i++) s = ok(changeAttribute(s, snover, 'Dexterity', 1));
    expect(deriveSheet(s, snover, 'vitality-both').attributes.Dexterity).toBe(5);
    expect(changeAttribute(s, snover, 'Dexterity', 1)).toEqual({ ok: false, reason: 'at-limit' });
  });

  it('- is refused below the species base', () => {
    expect(changeAttribute(make(), snover, 'Strength', -1)).toEqual({
      ok: false,
      reason: 'at-minimum',
    });
  });

  it('skills obey the rank limit', () => {
    let s = make();
    s = ok(changeSkill(s, 'Brawl', 1));
    s = ok(changeSkill(s, 'Brawl', 1));
    expect(changeSkill(s, 'Brawl', 1)).toEqual({ ok: false, reason: 'at-limit' });
  });

  it('extra skills share the skill budget', () => {
    let s: PokemonSheet = { ...make(), extraSkills: [{ name: 'Surf', value: 0 }] };
    s = ok(changeExtraSkill(s, 0, 1));
    expect(deriveSheet(s, snover, 'vitality-both').budgets.skills).toEqual({
      total: 10,
      spent: 1,
      left: 9,
    });
    s = ok(changeSkill(s, 'Brawl', 1));
    expect(deriveSheet(s, snover, 'vitality-both').budgets.skills.spent).toBe(2);
    expect(changeExtraSkill(s, 0, -1).ok).toBe(true);
  });

  it('over-budget after a rank drop keeps points and blocks +', () => {
    let s = make('Standard');
    for (let i = 0; i < 2; i++) s = ok(changeAttribute(s, snover, 'Strength', 1));
    for (let i = 0; i < 2; i++) s = ok(changeAttribute(s, snover, 'Vitality', 1));
    s = { ...s, rank: 'Rookie' };
    expect(deriveSheet(s, snover, 'vitality-both').budgets.attributes.left).toBe(-2);
    expect(changeAttribute(s, snover, 'Dexterity', 1)).toEqual({ ok: false, reason: 'no-points' });
    const down = changeAttribute(s, snover, 'Strength', -1);
    expect(down.ok).toBe(true);
    expect(s.attributePoints.Strength).toBe(2);
    expect(s.attributePoints.Vitality).toBe(2);
  });

  it('current HP never goes below 0 when max HP drops', () => {
    const s = { ...make(), damage: 9 };
    const d = deriveSheet(s, snover, 'vitality-both');
    expect(d.currentHp).toBe(0);
    expect(d.fainted).toBe(true);
  });

  it('clampTrack keeps values in range', () => {
    const s = make();
    expect(clampTrack(s, 'trainingPoints', -3, snover, 'vitality-both').trainingPoints).toBe(0);
    expect(clampTrack(s, 'happiness', 7, snover, 'vitality-both').happiness).toBe(5);
    expect(clampTrack(s, 'damage', 99, snover, 'vitality-both').damage).toBe(5);
    expect(clampTrack(s, 'willSpent', 99, snover, 'vitality-both').willSpent).toBe(5);
  });

  it('stepTrack starts from the max when the value is above it', () => {
    // Max HP and Will are 5: damage 7 and Will spent 9 are left over from a bigger max.
    const s = { ...make(), damage: 7, willSpent: 9 };
    expect(stepTrack(s, 'damage', -1, snover, 'vitality-both').damage).toBe(4);
    expect(stepTrack(s, 'willSpent', -1, snover, 'vitality-both').willSpent).toBe(4);
    expect(stepTrack(s, 'damage', 1, snover, 'vitality-both').damage).toBe(5);
    expect(stepTrack({ ...s, damage: 2 }, 'damage', 1, snover, 'vitality-both').damage).toBe(3);
    expect(stepTrack({ ...s, damage: 0 }, 'damage', -1, snover, 'vitality-both').damage).toBe(0);
  });

  it('battle bond is derived', () => {
    const s = { ...make(), happiness: 5, loyalty: 5 };
    expect(deriveSheet(s, snover, 'vitality-both').battleBond).toBe(5);
  });
});
