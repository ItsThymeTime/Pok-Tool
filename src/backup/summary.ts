import type { SaveData } from '../save/types';

/** Whether the save holds anything the player would miss. */
export function hasContent({ trainer, pokemon, boxNames }: SaveData): boolean {
  return !!trainer || pokemon.length > 0 || !!boxNames?.some((name) => name.trim() !== '');
}

/**
 * Who and what a save holds: "Ash and 12 Pokémon". '' when there's neither. A trainer with no
 * name is called `unnamed`.
 */
export function saveSummary({ trainer, pokemon }: SaveData, unnamed: string): string {
  const parts: string[] = [];
  if (trainer) parts.push(trainer.name.trim() || unnamed);
  if (pokemon.length > 0) parts.push(`${pokemon.length} Pokémon`);
  return parts.join(' and ');
}
