import { describe, expect, it } from 'vitest';
import type { ItemRecord, PokemonRecord } from '../data/records';
import type { EvolutionEdge, EvolutionFamily } from '../data/types';
import {
  battleFormOptions,
  formLock,
  newBattleForm,
  newRoundForm,
  spendMegaCharges,
  stayMega,
  switchOff,
  switchOn,
  type BattleFormOption,
  type FormContext,
} from './battleForms';
import { createSheet, type PokemonSheet } from './pokemonSheet';
import { createTrainer, type TrainerSheet } from './trainerSheet';

const species = (
  _id: string,
  Name: string,
  abilities: string[],
  stats: Partial<Record<string, number>> = {},
): PokemonRecord =>
  ({
    _id,
    Name,
    Type1: 'Grass',
    Type2: '',
    BaseHP: 4,
    Strength: 2,
    MaxStrength: 5,
    Dexterity: 1,
    MaxDexterity: 3,
    Vitality: 2,
    MaxVitality: 5,
    Special: 2,
    MaxSpecial: 5,
    Insight: 2,
    MaxInsight: 5,
    Ability1: abilities[0] ?? '',
    Ability2: abilities[1] ?? '',
    HiddenAbility: '',
    EventAbilities: '',
    familyId: _id,
    ...stats,
  }) as unknown as PokemonRecord;

const abomasnow = species('abomasnow', 'Abomasnow', ['Snow Warning', 'Soundproof']);
const megaAbomasnow = species('abomasnow-mega-form', 'Mega Abomasnow', ['Snow Warning'], {
  MaxDexterity: 2,
});
const greninja = species('greninja', 'Greninja', ['Torrent', 'Protean']);
const bondGreninja = species('greninja-battle-bond-form', 'Battle Bond Greninja', ['Protean']);
const zacian = species('zacian', 'Zacian', ['Intrepid Sword']);
const crownZacian = species('zacian-crown-form', 'Crowned Zacian', ['Intrepid Sword']);
const groudon = species('groudon', 'Groudon', ['Drought']);
const primalGroudon = species('groudon-primal-form', 'Primal Groudon', ['Desolate Land']);

const family = (id: string, edges: EvolutionEdge[]): EvolutionFamily => ({
  id,
  roots: [id],
  members: [...new Set(edges.flatMap((e) => [e.from, e.to]))],
  edges,
});

const items = [
  { _id: 'abomasite', Name: 'Abomasite' },
  { _id: 'ultranecrozium-z', Name: 'Ultranecrozium Z' },
] as unknown as ItemRecord[];

const snoverFamily = family('snover', [
  { from: 'snover', to: 'abomasnow', kind: 'Level', speed: 'Medium' },
  { from: 'abomasnow', to: 'abomasnow-mega-form', kind: 'Mega', item: 'Abomasite' },
]);

const sheetOf = (record: PokemonRecord, changes: Partial<PokemonSheet> = {}): PokemonSheet => ({
  ...createSheet(record, 'Ace', 'u1', { area: 'party', index: 0 }),
  ...changes,
});

const keyStone = (charges: number, owned = true): TrainerSheet => ({
  ...createTrainer(),
  keyStone: { owned, charges },
});

const megaOption: BattleFormOption = {
  formId: 'abomasnow-mega-form',
  kind: 'mega',
  itemName: 'Abomasite',
  moveId: null,
};

const ctx = (changes: Partial<FormContext> = {}): FormContext => ({
  heldItemName: 'Abomasite',
  moveIds: [],
  trainer: keyStone(1),
  currentWill: 1,
  battleBond: 0,
  battleBondUsed: false,
  ...changes,
});

describe('battleFormOptions', () => {
  it('finds Megas with their stone', () => {
    expect(battleFormOptions('abomasnow', snoverFamily, items)).toEqual([megaOption]);
    expect(battleFormOptions('snover', snoverFamily, items)).toEqual([]);
    const charizard = family('charizard', [
      { from: 'charizard', to: 'charizard-mega-x-form', kind: 'Mega', item: 'Charizardite X' },
      { from: 'charizard', to: 'charizard-mega-y-form', kind: 'Mega', item: 'Charizardite Y' },
    ]);
    expect(battleFormOptions('charizard', charizard, items).map((o) => o.itemName)).toEqual([
      'Charizardite X',
      'Charizardite Y',
    ]);
  });

  it("Rayquaza's Mega needs Dragon Ascent", () => {
    const rayquaza = family('rayquaza', [
      {
        from: 'rayquaza',
        to: 'rayquaza-mega-form',
        kind: 'Mega',
        special: 'Learning Dragon Ascent',
      },
    ]);
    expect(battleFormOptions('rayquaza', rayquaza, items)).toEqual([
      { formId: 'rayquaza-mega-form', kind: 'mega', itemName: null, moveId: 'dragon-ascent' },
    ]);
  });

  it('finds switch forms by the rules table', () => {
    const g = family('greninja', [
      { from: 'greninja', to: 'greninja-battle-bond-form', kind: 'Form' },
    ]);
    expect(battleFormOptions('greninja', g, items)).toEqual([
      { formId: 'greninja-battle-bond-form', kind: 'battle-bond', itemName: null, moveId: null },
    ]);
    const n = family('necrozma', [
      { from: 'necrozma-dusk-mane-form', to: 'necrozma-ultra-burst-form', kind: 'Special' },
    ]);
    expect(battleFormOptions('necrozma-dusk-mane-form', n, items)).toEqual([
      {
        formId: 'necrozma-ultra-burst-form',
        kind: 'ultra-burst',
        itemName: 'Ultranecrozium Z',
        moveId: null,
      },
    ]);
    const z = family('zacian', [{ from: 'zacian', to: 'zacian-crown-form', kind: 'Form' }]);
    expect(battleFormOptions('zacian', z, items).map((o) => o.kind)).toEqual(['crown']);
  });

  it('ignores Form edges that are not switch forms', () => {
    const f = family('rotom', [{ from: 'rotom', to: 'rotom-heat-form', kind: 'Form' }]);
    expect(battleFormOptions('rotom', f, items)).toEqual([]);
    expect(battleFormOptions('rotom', undefined, items)).toEqual([]);
  });
});

describe('formLock', () => {
  it('checks a Mega in order', () => {
    expect(formLock(megaOption, ctx({ heldItemName: '' }))).toEqual({
      reason: 'item',
      itemName: 'Abomasite',
    });
    expect(formLock(megaOption, ctx({ heldItemName: ' abomasite', trainer: undefined }))).toEqual({
      reason: 'no-key-stone',
    });
    expect(formLock(megaOption, ctx({ trainer: keyStone(5, false) }))).toEqual({
      reason: 'no-key-stone',
    });
    expect(formLock(megaOption, ctx({ trainer: keyStone(0) }))).toEqual({ reason: 'no-charges' });
    expect(formLock(megaOption, ctx({ currentWill: 0 }))).toEqual({ reason: 'no-will' });
    expect(formLock(megaOption, ctx())).toBeNull();
  });

  it('Rayquaza needs the move', () => {
    const ray: BattleFormOption = {
      formId: 'rayquaza-mega-form',
      kind: 'mega',
      itemName: null,
      moveId: 'dragon-ascent',
    };
    expect(formLock(ray, ctx({ heldItemName: '' }))).toEqual({
      reason: 'move',
      moveId: 'dragon-ascent',
    });
    expect(formLock(ray, ctx({ heldItemName: '', moveIds: ['dragon-ascent'] }))).toBeNull();
  });

  it('Ultra Burst needs its item', () => {
    const burst: BattleFormOption = {
      formId: 'necrozma-ultra-burst-form',
      kind: 'ultra-burst',
      itemName: 'Ultranecrozium Z',
      moveId: null,
    };
    expect(formLock(burst, ctx({ heldItemName: 'Leftovers' }))).toEqual({
      reason: 'item',
      itemName: 'Ultranecrozium Z',
    });
    expect(formLock(burst, ctx({ heldItemName: 'ultranecrozium z', trainer: undefined }))).toBe(
      null,
    );
  });

  it('Battle Bond needs level 5 unused', () => {
    const bond: BattleFormOption = {
      formId: 'greninja-battle-bond-form',
      kind: 'battle-bond',
      itemName: null,
      moveId: null,
    };
    expect(formLock(bond, ctx({ battleBond: 4 }))).toEqual({ reason: 'bond-level' });
    expect(formLock(bond, ctx({ battleBond: 5, battleBondUsed: true }))).toEqual({
      reason: 'bond-used',
    });
    expect(formLock(bond, ctx({ battleBond: 5 }))).toBeNull();
  });

  it('Primal and Crown are never locked', () => {
    const none = ctx({ heldItemName: '', trainer: undefined, currentWill: 0 });
    for (const kind of ['primal', 'crown'] as const) {
      expect(formLock({ formId: 'x', kind, itemName: null, moveId: null }, none)).toBeNull();
    }
  });
});

describe('switching', () => {
  const before = sheetOf(abomasnow, {
    ability: 'Soundproof',
    damage: 3,
    willSpent: 1,
    statuses: ['Poison'],
    attributePoints: { Strength: 0, Dexterity: 2, Vitality: 0, Special: 0, Insight: 0 },
  });

  it('switchOn a Mega keeps the original track apart', () => {
    const mega = switchOn(before, megaAbomasnow, 'mega');
    expect(mega.battleForm?.baseTrack).toEqual({
      damage: 3,
      lethalDamage: 0,
      willSpent: 2,
      statuses: ['Poison'],
    });
    expect(mega.battleForm?.kind).toBe('mega');
    expect(mega.battleForm?.stayPending).toBe(false);
    expect([mega.damage, mega.willSpent, mega.statuses]).toEqual([0, 0, []]);
    expect(mega.speciesId).toBe('abomasnow-mega-form');
    expect(mega.speciesName).toBe('Mega Abomasnow');
    expect(mega.ability).toBe('Snow Warning');
  });

  it("switchOn trims points to the form's limits", () => {
    expect(switchOn(before, megaAbomasnow, 'mega').attributePoints.Dexterity).toBe(1);
  });

  it('switchOff restores the original form exactly', () => {
    const mega = switchOn(before, megaAbomasnow, 'mega');
    const hurt = { ...mega, damage: 4, statuses: ['1st Degree Burn' as const] };
    const back = switchOff(hurt);
    expect(back).toEqual({ ...before, willSpent: 2 });
    expect('battleForm' in back).toBe(false);
  });

  it('switchOn Battle Bond heals and uses Battle Bond; switchOff keeps the heal', () => {
    const hurt = sheetOf(greninja, {
      damage: 3,
      willSpent: 2,
      lethalDamage: 1,
      statuses: ['Sleep'],
    });
    const on = switchOn(hurt, bondGreninja, 'battle-bond');
    expect([on.damage, on.lethalDamage, on.willSpent, on.statuses]).toEqual([0, 0, 0, []]);
    expect(on.combat.battleBondUsed).toBe(true);
    expect(on.battleForm?.baseTrack).toBeNull();
    expect(on.ability).toBe('Protean');
    const off = switchOff({ ...on, damage: 1 });
    expect(off.speciesId).toBe('greninja');
    expect(off.damage).toBe(1);
    expect(off.ability).toBe('Torrent');
  });

  it('Crown shares the track', () => {
    const on = switchOn(sheetOf(zacian, { damage: 2 }), crownZacian, 'crown');
    expect(on.damage).toBe(2);
    expect(switchOff({ ...on, damage: 5 }).damage).toBe(5);
  });

  it('switchOn with a form already on changes nothing; switchOff with none changes nothing', () => {
    const mega = switchOn(before, megaAbomasnow, 'mega');
    expect(switchOn(mega, megaAbomasnow, 'mega')).toBe(mega);
    expect(switchOff(before)).toBe(before);
  });

  it('formBuilds are untouched by a battle form', () => {
    const formBuilds = {
      other: { attributePoints: before.attributePoints, ability: 'Snow Warning' },
    };
    const mega = switchOn({ ...before, formBuilds }, megaAbomasnow, 'mega');
    expect(mega.formBuilds).toEqual(formBuilds);
    expect(switchOff(mega).formBuilds).toEqual(formBuilds);
  });
});

describe('Key Stone and rounds', () => {
  const mega = switchOn(sheetOf(abomasnow), megaAbomasnow, 'mega');

  it('spendMegaCharges', () => {
    expect(spendMegaCharges(undefined, 1)).toBeNull();
    expect(spendMegaCharges(keyStone(5, false), 1)).toBeNull();
    expect(spendMegaCharges(keyStone(0), 1)).toBeNull();
    expect(spendMegaCharges(keyStone(3), 1)?.keyStone.charges).toBe(2);
  });

  it('newRoundForm asks to stay Mega when a charge is left', () => {
    const used = { ...mega, combat: { ...mega.combat, actionsUsed: 3, used: ['evasion'] } };
    const r = newRoundForm(used, keyStone(2));
    expect(r.ended).toBe(false);
    expect(r.sheet.battleForm?.stayPending).toBe(true);
    expect(r.sheet.combat.actionsUsed).toBe(0);
    expect(r.sheet.combat.used).toEqual([]);
  });

  it('newRoundForm ends a Mega with no charges', () => {
    const r = newRoundForm(mega, keyStone(0));
    expect(r.ended).toBe(true);
    expect(r.sheet.speciesId).toBe('abomasnow');
    expect(r.sheet.battleForm).toBeUndefined();
  });

  it('newRoundForm leaves Primal alone', () => {
    const primal = switchOn(sheetOf(groudon), primalGroudon, 'primal');
    const r = newRoundForm(primal, undefined);
    expect(r.ended).toBe(false);
    expect(r.sheet.battleForm).toEqual(primal.battleForm);
  });

  it('stayMega spends a charge and clears the question', () => {
    const asked = newRoundForm(mega, keyStone(3)).sheet;
    const r = stayMega(asked, keyStone(3));
    expect(r?.trainer.keyStone.charges).toBe(2);
    expect(r?.sheet.battleForm?.stayPending).toBe(false);
    expect(stayMega(asked, keyStone(0))).toBeNull();
    expect(stayMega(mega, keyStone(3))).toBeNull();
  });

  it('newBattleForm ends Mega and Ultra Burst only', () => {
    const inBattle = {
      ...mega,
      combat: { actionsUsed: 2, used: ['clash'], battleBondUsed: true },
    };
    const r = newBattleForm(inBattle);
    expect(r.ended).toBe(true);
    expect(r.sheet.speciesId).toBe('abomasnow');
    expect(r.sheet.combat).toEqual({ actionsUsed: 0, used: [], battleBondUsed: false });
    const crowned = switchOn(sheetOf(zacian), crownZacian, 'crown');
    const c = newBattleForm(crowned);
    expect(c.ended).toBe(false);
    expect(c.sheet.speciesId).toBe('zacian-crown-form');
  });
});
