import type { MoveRecord, NatureRecord, PokemonRecord } from '../data/records';
import type { Rank } from '../rules';

/** Hand-made records for the generator tests. */
export function move(name: string, over: Partial<MoveRecord> = {}): MoveRecord {
  return {
    _id: name.trim().toLowerCase().replace(/ /g, '-'),
    Name: name,
    Type: 'Normal',
    Power: 2,
    Damage1: 'Strength',
    Damage2: '',
    Accuracy1: 'Dexterity',
    Accuracy2: 'Brawl',
    Target: 'Foe',
    Effect: '',
    Description: '',
    Category: 'Physical',
    ...over,
  } as MoveRecord;
}

export function species(over: Partial<PokemonRecord> = {}): PokemonRecord {
  return {
    _id: 'testmon',
    Name: 'Testmon',
    Type1: 'Grass',
    Type2: 'Ice',
    BaseHP: 3,
    Strength: 2,
    MaxStrength: 5,
    Dexterity: 1,
    MaxDexterity: 5,
    Vitality: 2,
    MaxVitality: 5,
    Special: 2,
    MaxSpecial: 5,
    Insight: 2,
    MaxInsight: 5,
    Ability1: 'Snow Warning',
    Ability2: 'Overgrow',
    HiddenAbility: 'Soundproof',
    EventAbilities: 'Eventy, Other',
    RecommendedRank: 'Standard',
    Legendary: false,
    familyId: 'testmon',
    Moves: [],
    ...over,
  } as unknown as PokemonRecord;
}

/** Ten damaging and support moves across ranks, plus their learnset. */
export const MOVES: MoveRecord[] = [
  move('Tackle'),
  move('Leer', { Category: 'Support', Power: 0, Damage1: '' }),
  move('Powder Snow', { Type: 'Ice', Category: 'Special', Damage1: 'Special' }),
  move('Razor Leaf', { Type: 'Grass' }),
  move('Growl', { Category: 'Support', Power: 0, Damage1: '' }),
  move('Fire Blast', { Type: 'Fire', Category: 'Special', Damage1: 'Special' }),
  move('Strength', { Damage1: 'Strength' }),
  move('Mist', { Type: 'Ice', Category: 'Support', Power: 0, Damage1: '' }),
  move('Ice Shard', { Type: 'Ice' }),
  move('Blizzard', { Type: 'Ice', Category: 'Special', Damage1: 'Special' }),
];
export const learn = (Name: string, Learned: Rank) => ({ Name, Learned });
export const LEARNSET = [
  learn('Tackle', 'Starter'),
  learn('Leer', 'Starter'),
  learn('Powder Snow', 'Rookie'),
  learn('Razor Leaf', 'Rookie'),
  learn('Growl', 'Rookie'),
  learn('FIre Blast', 'Standard'),
  learn('Strength ', 'Standard'),
  learn('Mist', 'Advanced'),
  learn('Ice Shard', 'Expert'),
  learn('Blizzard', 'Ace'),
];

export const NATURES = [
  { _id: 'hardy', Name: 'Hardy' },
  { _id: 'brave', Name: 'Brave' },
] as unknown as NatureRecord[];
