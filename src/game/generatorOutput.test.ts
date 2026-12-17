import { describe, expect, it } from 'vitest';
import type { EvolutionFamily } from '../data/types';
import { move, species } from '../test/generatorFixtures';
import { seededRng } from '../test/rng';
import { GENERATED_SLOT } from './generatorBuild';
import { megaBaseId, megaToNormal, pokemonText } from './generatorOutput';
import { createSheet, deriveSheet, type PokemonSheet } from './pokemonSheet';

const family: EvolutionFamily = {
  id: 'snover',
  roots: ['snover'],
  members: ['snover', 'abomasnow', 'abomasnow-mega-form'],
  edges: [
    { from: 'snover', to: 'abomasnow', kind: 'Level' },
    { from: 'abomasnow', to: 'abomasnow-mega-form', kind: 'Mega' },
  ],
};

describe('mega to normal form', () => {
  it("megaBaseId finds the Mega's normal form", () =>
    expect(megaBaseId('abomasnow-mega-form', family)).toBe('abomasnow'));

  it('megaBaseId is null for a non-Mega', () => {
    expect(megaBaseId('abomasnow', family)).toBeNull();
    expect(megaBaseId('abomasnow-mega-form', undefined)).toBeNull();
  });

  const mega = species({
    _id: 'abomasnow-mega-form',
    Name: 'Abomasnow (Mega Form)',
    Strength: 3,
    MaxStrength: 7,
    Ability1: 'Snow Warning',
    Ability2: '',
  });
  const normal = species({
    _id: 'abomasnow',
    Name: 'Abomasnow',
    Strength: 3,
    MaxStrength: 5,
    Ability1: 'Snow Warning',
    Ability2: 'Soundproof',
    HiddenAbility: 'Hidden One',
  });
  const megaSheet = (ability: string): PokemonSheet => ({
    ...createSheet(mega, 'Expert', 'u1', GENERATED_SLOT),
    ability,
    attributePoints: { Strength: 4, Dexterity: 1, Vitality: 1, Special: 1, Insight: 1 },
  });

  it('megaToNormal keeps points that fit and cuts the rest', () => {
    const sheet = megaToNormal(megaSheet('Snow Warning'), normal, seededRng(1));
    expect(sheet.speciesId).toBe('abomasnow');
    expect(sheet.speciesName).toBe('Abomasnow');
    expect(sheet.attributePoints).toEqual({
      Strength: 2,
      Dexterity: 1,
      Vitality: 1,
      Special: 1,
      Insight: 1,
    });
  });

  it('megaToNormal keeps the ability when the normal form has it, else picks Ability1 or Ability2', () => {
    expect(megaToNormal(megaSheet('Snow Warning'), normal, seededRng(1)).ability).toBe(
      'Snow Warning',
    );
    const seen = new Set<string>();
    for (let seed = 0; seed < 100; seed++)
      seen.add(megaToNormal(megaSheet('Mega Only'), normal, seededRng(seed)).ability);
    expect([...seen].sort()).toEqual(['Snow Warning', 'Soundproof']);
  });
});

describe('copy as text', () => {
  const snover = species({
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
  });
  const moves = [
    move('Powder Snow', {
      Type: 'Ice',
      Category: 'Special',
      Power: 2,
      Accuracy1: 'Dexterity',
      Accuracy2: 'Channel',
      Damage1: 'Special',
    }),
    move('Leer', {
      Category: 'Support',
      Power: 0,
      Accuracy1: 'Dexterity',
      Accuracy2: 'Brawl',
      Damage1: '',
    }),
    move('Odd', { Category: 'Physical', Accuracy1: 'Will', Accuracy2: '', Damage1: 'Varies' }),
  ];
  const sheet: PokemonSheet = {
    ...createSheet(snover, 'Standard', 'u1', GENERATED_SLOT),
    nickname: 'Frosty',
    ability: 'Snow Warning',
    natureId: 'adamant',
    attributePoints: { Strength: 1, Dexterity: 0, Vitality: 1, Special: 0, Insight: 0 },
    socialPoints: { Tough: 1, Cool: 0, Beauty: 0, Cute: 1, Clever: 0 },
    skills: {
      ...createSheet(snover, 'Standard', 'u1', GENERATED_SLOT).skills,
      Brawl: 2,
      Channel: 1,
      Clash: 1,
      Evasion: 1,
      Alert: 1,
    },
    moves: [{ moveId: 'powder-snow' }, { moveId: 'leer' }, { moveId: 'odd' }],
  };
  const view = (s: PokemonSheet) => ({
    sheet: s,
    species: snover,
    derived: deriveSheet(s, snover, 'vitality-both'),
  });

  it('pokemonText matches the format', () =>
    expect(pokemonText(view(sheet), moves, 'Adamant')).toBe(
      [
        'Frosty (Snover), Standard',
        'Grass / Ice · Ability: Snow Warning · Nature: Adamant',
        'HP 6 · Will 5 · Def 3 · Sp.Def 3 · Initiative 2 · Evasion 2 · Clash 4 physical / 3 special',
        'Attributes: Strength 3/4 · Dexterity 1/3 · Vitality 3/4 · Special 2/4 · Insight 2/4',
        'Social: Tough 2 · Cool 1 · Beauty 1 · Cute 2 · Clever 1',
        'Skills: Brawl 2 · Channel 1 · Clash 1 · Evasion 1 · Alert 1',
        'Moves:',
        '- Powder Snow (Ice, Special): accuracy 2, damage 5',
        '- Leer (Normal, Support): accuracy 3',
        '- Odd (Normal, Physical): accuracy —, damage —',
      ].join('\n'),
    ));

  it('pokemonText leaves out empty lines', () => {
    const plain: PokemonSheet = {
      ...createSheet(snover, 'Rookie', 'u2', GENERATED_SLOT),
      ability: '',
    };
    expect(pokemonText(view(plain), moves, null)).toBe(
      [
        'Snover, Rookie',
        'Grass / Ice',
        'HP 5 · Will 5 · Def 2 · Sp.Def 2 · Initiative 1 · Evasion 1 · Clash 2 physical / 2 special',
        'Attributes: Strength 2/4 · Dexterity 1/3 · Vitality 2/4 · Special 2/4 · Insight 2/4',
        'Social: Tough 1 · Cool 1 · Beauty 1 · Cute 1 · Clever 1',
      ].join('\n'),
    );
  });
});
