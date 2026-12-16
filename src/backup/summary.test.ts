import { describe, expect, it } from 'vitest';
import type { PokemonSheet } from '../game/pokemonSheet';
import { createTrainer } from '../game/trainerSheet';
import { emptySave } from '../save/types';
import { hasContent, saveSummary } from './summary';

const two = [{}, {}] as PokemonSheet[];

describe('saveSummary', () => {
  it('names the trainer and counts the Pokémon', () => {
    const trainer = { ...createTrainer(), name: ' Ash ' };
    expect(saveSummary({ ...emptySave(), trainer, pokemon: two }, 'your trainer')).toBe(
      'Ash and 2 Pokémon',
    );
    expect(saveSummary(emptySave(), 'your trainer')).toBe('');
  });

  it('a trainer with no name is called what the caller says', () => {
    const save = { ...emptySave(), trainer: createTrainer(), pokemon: two };
    expect(saveSummary(save, 'your trainer')).toBe('your trainer and 2 Pokémon');
    expect(saveSummary(save, 'A trainer')).toBe('A trainer and 2 Pokémon');
  });
});

describe('hasContent', () => {
  it('counts a trainer, a Pokémon or a named box', () => {
    expect(hasContent(emptySave())).toBe(false);
    expect(hasContent({ ...emptySave(), boxNames: ['', ' '] })).toBe(false);
    expect(hasContent({ ...emptySave(), boxNames: ['Ice'] })).toBe(true);
    expect(hasContent({ ...emptySave(), trainer: createTrainer() })).toBe(true);
    expect(hasContent({ ...emptySave(), pokemon: two })).toBe(true);
  });
});
