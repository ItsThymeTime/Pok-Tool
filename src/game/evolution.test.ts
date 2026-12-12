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
  requirementText,
} from './evolution';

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
    expect(option.requirement).toBeNull();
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
    expect(options.map((o) => o.requirement)).toEqual([
      'Needs Wearing Auspicious Armor',
      'Needs Wearing Malicious Armor',
    ]);
  });

  it('a Special edge with an item is free and names the item', () => {
    const kirlia = family('kirlia', [
      { from: 'kirlia', to: 'gallade', kind: 'Special', item: 'Dawn Stone' },
    ]);
    const [option] = evolutionOptions('kirlia', kirlia);
    expect(option.cost).toEqual({ kind: 'fixed', points: 0 });
    expect(option.requirement).toBe('Needs Dawn Stone');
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

describe('requirementText', () => {
  it('stat requirement text', () => {
    expect(requirementText({ from: 'a', to: 'b', kind: 'Stat', stat: 'Loyalty', value: '5' })).toBe(
      'Needs Loyalty 5',
    );
  });

  it('trades and extras', () => {
    expect(
      requirementText({
        from: 'a',
        to: 'b',
        kind: 'Trade',
        item: 'Metal Coat',
        extra: { Region: 'Alola' },
      }),
    ).toBe('Needs Metal Coat, a trade, Alola');
    expect(requirementText({ from: 'a', to: 'b', kind: 'Level', speed: 'Fast' })).toBeNull();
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
