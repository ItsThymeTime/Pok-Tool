import { describe, expect, it } from 'vitest';
import type { EvolutionEdge, EvolutionFamily } from '../data/types';
import type { PokemonRecord } from '../data/records';
import { createSheet } from './pokemonSheet';
import {
  affordable,
  changeForm,
  changeSpecies,
  evolutionOptions,
  evolve,
  formAbility,
  formOptions,
  checkEvolution,
  findStone,
  reminderParts,
  takeStone,
  type EvolutionOption,
} from './evolution';
import { createTrainer, type PocketEntry } from './trainerSheet';

const family = (id: string, edges: EvolutionEdge[]): EvolutionFamily => ({
  id,
  roots: [id],
  members: [...new Set(edges.flatMap((e) => [e.from, e.to]))],
  edges,
});

const snoverFamily = family('snover', [
  { from: 'snover', to: 'abomasnow', kind: 'Level', speed: 'Medium' },
  { from: 'abomasnow', to: 'abomasnow-mega-form', kind: 'Mega', item: 'Abomasite' },
]);

const charcadet = family('charcadet', [
  { from: 'charcadet', to: 'armarouge', kind: 'Special', special: 'Wearing Auspicious Armor' },
  { from: 'charcadet', to: 'ceruledge', kind: 'Special', special: 'Wearing Malicious Armor' },
]);

describe('evolutionOptions', () => {
  it('Snover evolves into Abomasnow for 30', () => {
    const [option, ...rest] = evolutionOptions('snover', snoverFamily);
    expect(rest).toEqual([]);
    expect(option.targetId).toBe('abomasnow');
    expect(option.cost).toEqual({ kind: 'fixed', points: 30 });
    expect(option.reminders).toEqual([]);
    expect(option.stats).toEqual([]);
    expect(option.stone).toBeNull();
  });

  it('a Mega edge is not an evolution', () => {
    expect(evolutionOptions('abomasnow', snoverFamily)).toEqual([]);
  });

  it('no family means no options', () => {
    expect(evolutionOptions('snover', undefined)).toEqual([]);
  });

  it('Charcadet has two free evolutions with their requirement', () => {
    const options = evolutionOptions('charcadet', charcadet);
    expect(options.map((o) => o.cost)).toEqual([
      { kind: 'fixed', points: 0 },
      { kind: 'fixed', points: 0 },
    ]);
    expect(options.map((o) => o.reminders)).toEqual([
      ['Wearing Auspicious Armor'],
      ['Wearing Malicious Armor'],
    ]);
  });

  it('a Special edge with a stone is free and needs the stone', () => {
    const kirlia = family('kirlia', [
      { from: 'kirlia', to: 'gallade', kind: 'Special', item: 'Dawn Stone' },
    ]);
    const [option] = evolutionOptions('kirlia', kirlia);
    expect(option.cost).toEqual({ kind: 'fixed', points: 0 });
    expect(option.stone).toBe('Dawn Stone');
    expect(option.reminders).toEqual([]);
  });

  it('a level edge without speed asks for a speed', () => {
    const f = family('a', [{ from: 'a', to: 'b', kind: 'Level' }]);
    const g = family('a', [{ from: 'a', to: 'b', kind: 'Level', speed: 'Unknown' }]);
    expect(evolutionOptions('a', f)[0].cost).toEqual({ kind: 'pick-speed' });
    expect(evolutionOptions('a', g)[0].cost).toEqual({ kind: 'pick-speed' });
  });

  it('form targets are never evolutions', () => {
    const necrozma = family('necrozma', [
      { from: 'necrozma', to: 'necrozma-dusk-mane-form', kind: 'Special' },
      { from: 'necrozma', to: 'necrozma-dawn-wings-form', kind: 'Special' },
      { from: 'necrozma', to: 'necrozma-ultra-burst-form', kind: 'Special' },
    ]);
    const calyrex = family('calyrex', [
      { from: 'calyrex', to: 'calyrex-ice-rider-form', kind: 'Special' },
    ]);
    expect(evolutionOptions('necrozma', necrozma)).toEqual([]);
    expect(evolutionOptions('calyrex', calyrex)).toEqual([]);
  });
});

describe('reminderParts', () => {
  it('an enforced stat is not a reminder; another stat is', () => {
    expect(
      reminderParts({ from: 'a', to: 'b', kind: 'Stat', stat: 'Loyalty', value: '5' }),
    ).toEqual([]);
    expect(reminderParts({ from: 'a', to: 'b', kind: 'Stat', stat: 'Beauty', value: '5' })).toEqual(
      ['Beauty 5'],
    );
  });

  it('trades and extras', () => {
    expect(
      reminderParts({
        from: 'a',
        to: 'b',
        kind: 'Trade',
        item: 'Metal Coat',
        extra: { Region: 'Alola' },
      }),
    ).toEqual(['Metal Coat', 'a trade', 'Alola']);
    expect(reminderParts({ from: 'a', to: 'b', kind: 'Level', speed: 'Fast' })).toEqual([]);
  });
});

describe('affordable', () => {
  it('29 Training Points cannot afford Medium, 30 can', () => {
    const [option] = evolutionOptions('snover', snoverFamily);
    expect(affordable(option, 29)).toBe(false);
    expect(affordable(option, 30)).toBe(true);
  });

  it('pick-speed needs only the cheapest speed', () => {
    const [option] = evolutionOptions('a', family('a', [{ from: 'a', to: 'b', kind: 'Level' }]));
    expect(affordable(option, 9)).toBe(false);
    expect(affordable(option, 10)).toBe(true);
  });
});

describe('formOptions', () => {
  it('lists the other members of the group', () => {
    const rotom = formOptions('rotom-heat-form');
    expect(rotom).toContain('rotom');
    expect(rotom).toContain('rotom-wash-form');
    expect(rotom).not.toContain('rotom-heat-form');
    expect(formOptions('zygarde-50')).toContain('zygarde-cell');
    expect(formOptions('oricorio-baile-form')).toEqual([]);
    expect(formOptions('unknown')).toEqual([]);
  });
});

const species = (id: string, name: string, str: number, maxStr: number) =>
  ({
    _id: id,
    Name: name,
    BaseHP: 3,
    Strength: str,
    MaxStrength: maxStr,
    Dexterity: 1,
    MaxDexterity: 3,
    Vitality: 2,
    MaxVitality: 4,
    Special: 2,
    MaxSpecial: 4,
    Insight: 2,
    MaxInsight: 4,
    Ability1: 'A',
    Ability2: '',
    HiddenAbility: '',
    EventAbilities: '',
  }) as unknown as PokemonRecord;

const from = species('from', 'From', 1, 6);
const to = species('to', 'To', 2, 4);
const slot = { area: 'party', index: 0 } as const;
const sheetWith = () => ({
  ...createSheet(from, 'Rookie', 'u1', slot),
  attributePoints: { Strength: 3, Dexterity: 0, Vitality: 0, Special: 0, Insight: 0 },
  trainingPoints: 40,
  nickname: 'Pal',
});

describe('changeSpecies and evolve', () => {
  it('changeSpecies clamps points to the new max', () => {
    const next = changeSpecies(sheetWith(), to, 'B');
    expect(next.attributePoints.Strength).toBe(2);
    expect(next.speciesId).toBe('to');
    expect(next.speciesName).toBe('To');
    expect(next.ability).toBe('B');
    expect(next.nickname).toBe('Pal');
    expect(next.trainingPoints).toBe(40);
  });

  it('never clamps below zero', () => {
    const low = species('low', 'Low', 5, 4);
    expect(changeSpecies(sheetWith(), low, 'B').attributePoints.Strength).toBe(0);
  });

  it('evolve spends exactly the cost and refuses more than you have', () => {
    expect(evolve(sheetWith(), to, 'B', 30).trainingPoints).toBe(10);
    expect(() => evolve(sheetWith(), to, 'B', 41)).toThrow();
  });
});

describe('changeForm keeps a build per form', () => {
  // Shield and Blade have different limits: Shield's Vitality goes to 8, Blade's to 4.
  const shield = {
    ...species('shield', 'Shield', 2, 4),
    Vitality: 4,
    MaxVitality: 8,
    Ability1: 'Stance Change',
  } as PokemonRecord;
  const blade = { ...species('blade', 'Blade', 4, 8), Ability1: 'Stance Change' } as PokemonRecord;
  const shieldSheet = () => ({
    ...createSheet(shield, 'Ace', 'u1', slot),
    attributePoints: { Strength: 1, Dexterity: 0, Vitality: 4, Special: 0, Insight: 1 },
    ability: 'Stance Change',
  });

  it('a first visit trims the points to the new form, like changeSpecies', () => {
    const next = changeForm(shieldSheet(), blade, 'Stance Change');
    expect(next.speciesId).toBe('blade');
    // Blade's Vitality has room for 2 (2 of 4).
    expect(next.attributePoints).toEqual({
      Strength: 1,
      Dexterity: 0,
      Vitality: 2,
      Special: 0,
      Insight: 1,
    });
    expect(next.formBuilds).toEqual({
      shield: {
        attributePoints: { Strength: 1, Dexterity: 0, Vitality: 4, Special: 0, Insight: 1 },
        ability: 'Stance Change',
      },
    });
  });

  it('Shield → Blade → Shield restores the exact points', () => {
    const start = shieldSheet();
    const asBlade = changeForm(start, blade, 'Stance Change');
    const back = changeForm(asBlade, shield, 'Stance Change');
    expect(back.speciesId).toBe('shield');
    expect(back.attributePoints).toEqual(start.attributePoints);
    expect(back.ability).toBe('Stance Change');
  });

  it("each form's own build comes back, including points spent in that form", () => {
    const asBlade = changeForm(shieldSheet(), blade, 'Stance Change');
    const trained = {
      ...asBlade,
      attributePoints: { ...asBlade.attributePoints, Strength: 3 },
      skills: { ...asBlade.skills, Brawl: 2 },
      socialPoints: { ...asBlade.socialPoints, Cool: 1 },
    };
    const asShield = changeForm(trained, shield, 'Stance Change');
    expect(asShield.attributePoints.Strength).toBe(1);
    // Social attributes and skills are shared across forms.
    expect(asShield.skills.Brawl).toBe(2);
    expect(asShield.socialPoints.Cool).toBe(1);
    const bladeAgain = changeForm(asShield, blade, 'Stance Change');
    expect(bladeAgain.attributePoints).toEqual(trained.attributePoints);
  });

  it('the remembered ability comes back without a pick, when the form still has it', () => {
    const twoAbilities = { ...shield, Ability2: 'Other' } as PokemonRecord;
    const start = { ...shieldSheet(), ability: 'Other' };
    const asBlade = changeForm(start, blade, 'Stance Change');
    expect(asBlade.ability).toBe('Stance Change');
    expect(formAbility(asBlade, twoAbilities)).toBe('Other');
    expect(changeForm(asBlade, twoAbilities, 'ignored').ability).toBe('Other');
  });

  it('a first visit keeps the current ability when the form has it, else asks', () => {
    expect(formAbility(shieldSheet(), blade)).toBe('Stance Change');
    expect(formAbility({ ...shieldSheet(), ability: 'Gone' }, blade)).toBeNull();
    expect(changeForm({ ...shieldSheet(), ability: 'Gone' }, blade, 'Stance Change').ability).toBe(
      'Stance Change',
    );
  });

  it('a remembered ability the form no longer has needs a pick', () => {
    const asBlade = changeForm(shieldSheet(), blade, 'Stance Change');
    const renamed = { ...shield, Ability1: 'Renamed' } as PokemonRecord;
    expect(formAbility(asBlade, renamed)).toBeNull();
    const back = changeForm(asBlade, renamed, 'Renamed');
    expect(back.ability).toBe('Renamed');
    expect(back.attributePoints).toEqual(shieldSheet().attributePoints);
  });

  it('evolve still trims and remembers nothing', () => {
    const next = evolve(shieldSheet(), blade, 'Stance Change', 0);
    expect(next.attributePoints.Vitality).toBe(2);
    expect(next.formBuilds).toBeUndefined();
  });
});

describe('evolution requirements', () => {
  const only = (id: string, edge: EvolutionEdge): EvolutionOption =>
    evolutionOptions(id, family(id, [edge]))[0];
  const trainerWith = (big: PocketEntry[], small: PocketEntry[] = []) => ({
    ...createTrainer(),
    bigPocket: big,
    smallPocket: small,
  });
  const items = new Map([
    ['fire-stone', 'Fire Stone'],
    ['thunder-stone', 'Thunder Stone'],
  ]);
  const fire = { kind: 'item', itemId: 'fire-stone' } as const;
  const growlithe = only('growlithe', {
    from: 'growlithe',
    to: 'arcanine',
    kind: 'Stone',
    item: 'Fire Stone',
  });

  it('a stat edge needs that stat and leaves no reminder', () => {
    const o = only('riolu', {
      from: 'riolu',
      to: 'lucario',
      kind: 'Stat',
      stat: 'Loyalty',
      value: '5',
    });
    expect(o.stats).toEqual([{ stat: 'Loyalty', needs: 5 }]);
    expect(o.reminders).toEqual([]);
  });

  it('Espeon checks Happiness and keeps Sunlight as a reminder', () => {
    const o = only('eevee', {
      from: 'eevee',
      to: 'espeon',
      kind: 'Special',
      stat: 'Happiness',
      value: '4',
      special: 'Sunlight',
    });
    const sheet = { ...sheetWith(), happiness: 2 };
    expect(checkEvolution(o, sheet, undefined, items)).toEqual({
      locked: true,
      text: 'Needs Happiness 4 (has 2), Sunlight',
      stone: null,
    });
    expect(checkEvolution(o, { ...sheet, happiness: 4 }, undefined, items)).toEqual({
      locked: false,
      text: 'Needs Sunlight',
      stone: null,
    });
  });

  it('a stat value that is not a number stays a reminder', () => {
    const o = only('a', { from: 'a', to: 'b', kind: 'Stat', stat: 'Happiness', value: 'High' });
    expect(o.stats).toEqual([]);
    expect(o.reminders).toEqual(['Happiness High']);
  });

  it('Tadbulb names its stone in extra.Stone', () => {
    const o = only('tadbulb', {
      from: 'tadbulb',
      to: 'bellibolt',
      kind: 'Stone',
      extra: { Stone: 'Thunder Stone' },
    });
    expect(o.stone).toBe('Thunder Stone');
    expect(o.reminders).toEqual([]);
  });

  it('Alolan Raichu needs the stone and keeps the region as a reminder', () => {
    const o = only('pikachu', {
      from: 'pikachu',
      to: 'raichu-alolan-form',
      kind: 'Stone',
      item: 'Thunder Stone',
      extra: { Region: 'Alola' },
    });
    expect(o.stone).toBe('Thunder Stone');
    expect(o.reminders).toEqual(['Alola']);
  });

  it('a held item named Stone is not an evolution stone', () => {
    const o = only('happiny', {
      from: 'happiny',
      to: 'chansey',
      kind: 'Level',
      item: 'Oval Stone',
    });
    expect(o.stone).toBeNull();
    expect(o.reminders).toEqual(['Oval Stone']);
  });

  it('findStone looks in the big pocket, then the small one, by name', () => {
    expect(findStone(trainerWith([], [{ item: fire, quantity: 1 }]), 'Fire Stone', items)).toEqual({
      pocket: 'smallPocket',
      index: 0,
    });
    const text = { kind: 'text', text: '  fire STONE' } as const;
    expect(findStone(trainerWith([{ item: text, quantity: 2 }]), 'Fire Stone', items)).toEqual({
      pocket: 'bigPocket',
      index: 0,
    });
    const gone = { kind: 'item', itemId: 'gone' } as const;
    expect(findStone(trainerWith([{ item: gone, quantity: 1 }]), 'Fire Stone', items)).toBeNull();
    expect(findStone(undefined, 'Fire Stone', items)).toBeNull();
  });

  it('a stone evolution is locked without the stone and says so', () => {
    expect(checkEvolution(growlithe, sheetWith(), undefined, items)).toEqual({
      locked: true,
      text: 'Needs a Fire Stone in the bag',
      stone: null,
    });
    const t = trainerWith([{ item: fire, quantity: 1 }]);
    expect(checkEvolution(growlithe, sheetWith(), t, items)).toEqual({
      locked: false,
      text: null,
      stone: { pocket: 'bigPocket', index: 0 },
    });
  });

  it('takeStone takes one, and removes the entry at zero', () => {
    const t = trainerWith([
      { item: fire, quantity: 2 },
      { item: fire, quantity: 1 },
    ]);
    expect(takeStone(t, { pocket: 'bigPocket', index: 0 }).bigPocket).toEqual([
      { item: fire, quantity: 1 },
      { item: fire, quantity: 1 },
    ]);
    expect(takeStone(t, { pocket: 'bigPocket', index: 1 }).bigPocket).toEqual([
      { item: fire, quantity: 2 },
    ]);
  });

  it('takeStone refuses a slot that is gone', () => {
    expect(() => takeStone(trainerWith([]), { pocket: 'bigPocket', index: 0 })).toThrow();
  });
});
