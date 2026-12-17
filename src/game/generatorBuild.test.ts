import { describe, expect, it } from 'vitest';
import { POKEMON_ATTRIBUTES, RANKS, maxMovesKnown, type Rank } from '../rules';
import { LEARNSET, MOVES, NATURES, learn, move, species } from '../test/generatorFixtures';
import { legalProblems } from '../test/legal';
import { seededRng } from '../test/rng';
import { generatePokemon, isDamaging, learnableMoves, type GenerateInput } from './generatorBuild';
import { deriveSheet } from './pokemonSheet';

/** 1,600 builds: slow under a full parallel run. */
const SWEEP_TIMEOUT_MS = 60_000;

const input = (rank: Rank, over: Partial<GenerateInput> = {}): GenerateInput => ({
  species: species({ Moves: LEARNSET }),
  rank,
  mode: 'random',
  moves: MOVES,
  natures: NATURES,
  uid: 'u1',
  ...over,
});

describe('learnable moves', () => {
  it('learnableMoves stops at the rank and matches names loosely', () => {
    const mon = species({
      Moves: [...LEARNSET, learn('Any Move', 'Starter'), learn('Tackle', 'Rookie')],
    });
    expect(learnableMoves(mon, 'Rookie', MOVES).map((m) => m.Name)).toEqual([
      'Tackle',
      'Leer',
      'Powder Snow',
      'Razor Leaf',
      'Growl',
    ]);
    expect(learnableMoves(mon, 'Standard', MOVES).map((m) => m._id)).toContain('fire-blast');
    expect(learnableMoves(mon, 'Standard', MOVES).map((m) => m._id)).toContain('strength');
  });

  it('isDamaging', () => {
    for (const Category of ['Physical', 'Special', 'Physical/Special', 'Support/Physical/Special'])
      expect(isDamaging(move('X', { Category }))).toBe(true);
    expect(isDamaging(move('X', { Category: 'Support' }))).toBe(false);
  });
});

describe('random build', () => {
  it(
    'a random build is legal at every rank',
    () => {
      for (const rank of RANKS) {
        for (let seed = 0; seed < 200; seed++) {
          const i = input(rank);
          const sheet = generatePokemon(i, seededRng(seed));
          expect(legalProblems(sheet, i.species, MOVES), `${rank} seed ${seed}`).toEqual([]);
        }
      }
    },
    SWEEP_TIMEOUT_MS,
  );

  it('a random build spends every point it can', () => {
    for (let seed = 0; seed < 20; seed++) {
      const i = input('Standard');
      const sheet = generatePokemon(i, seededRng(seed));
      const { budgets } = deriveSheet(sheet, i.species, 'vitality-both');
      expect([budgets.attributes.left, budgets.skills.left, budgets.social.left]).toEqual([
        0, 0, 0,
      ]);
    }
  });

  it('capped attributes leave points unspent', () => {
    const capped = species({
      Moves: LEARNSET,
      MaxStrength: 2,
      MaxDexterity: 1,
      MaxVitality: 2,
      MaxSpecial: 2,
      MaxInsight: 2,
    });
    const sheet = generatePokemon(input('Ace', { species: capped }), seededRng(1));
    expect(deriveSheet(sheet, capped, 'vitality-both').budgets.attributes.left).toBe(10);
  });

  it('at Champion, attributes may go 2 past the max', () => {
    const capped = species({
      Moves: LEARNSET,
      MaxStrength: 2,
      MaxDexterity: 1,
      MaxVitality: 2,
      MaxSpecial: 2,
      MaxInsight: 2,
    });
    const sheet = generatePokemon(input('Champion', { species: capped }), seededRng(1));
    const derived = deriveSheet(sheet, capped, 'vitality-both');
    for (const a of POKEMON_ATTRIBUTES) expect(derived.attributes[a]).toBe(capped[`Max${a}`] + 2);
  });

  it('a species with fewer moves than slots gets all of them', () => {
    const few = species({ Moves: [learn('Tackle', 'Starter'), learn('Leer', 'Starter')] });
    const sheet = generatePokemon(input('Master', { species: few }), seededRng(2));
    expect(sheet.moves.map((m) => m.moveId).sort()).toEqual(['leer', 'tackle']);
  });

  it('fills every move slot when the learnset allows', () => {
    const i = input('Ace');
    const sheet = generatePokemon(i, seededRng(4));
    const insight = deriveSheet(sheet, i.species, 'vitality-both').attributes.Insight;
    expect(sheet.moves).toHaveLength(Math.min(maxMovesKnown(insight), LEARNSET.length));
  });

  it('the ability never comes from hidden or event abilities', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 500; seed++)
      seen.add(generatePokemon(input('Rookie'), seededRng(seed)).ability);
    expect([...seen].sort()).toEqual(['Overgrow', 'Snow Warning']);
  });

  it('a blank Ability2 is never picked, and no abilities gives none', () => {
    const one = species({ Moves: LEARNSET, Ability2: '' });
    for (let seed = 0; seed < 50; seed++)
      expect(generatePokemon(input('Rookie', { species: one }), seededRng(seed)).ability).toBe(
        'Snow Warning',
      );
    const none = species({ Moves: LEARNSET, Ability1: '', Ability2: '' });
    expect(generatePokemon(input('Rookie', { species: none }), seededRng(1)).ability).toBe('');
  });

  it('a newly caught Pokémon has a nature, Happiness 2 and Loyalty 1', () => {
    const sheet = generatePokemon(input('Rookie'), seededRng(5));
    expect(['hardy', 'brave']).toContain(sheet.natureId);
    expect([sheet.happiness, sheet.loyalty]).toEqual([2, 1]);
  });

  it('two seeds give different builds', () => {
    const a = generatePokemon(input('Advanced'), seededRng(1));
    const b = generatePokemon(input('Advanced'), seededRng(2));
    expect(a).not.toEqual(b);
  });
});
