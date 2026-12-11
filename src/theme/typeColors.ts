/** Standard Pokémon type colors (type badges, move dots). */
export const POKEMON_TYPES = [
  'Bug',
  'Dark',
  'Dragon',
  'Electric',
  'Fairy',
  'Fighting',
  'Fire',
  'Flying',
  'Ghost',
  'Grass',
  'Ground',
  'Ice',
  'Normal',
  'Poison',
  'Psychic',
  'Rock',
  'Steel',
  'Water',
] as const;

export type PokemonType = (typeof POKEMON_TYPES)[number];

export const TYPE_COLORS: Record<PokemonType, string> = {
  Bug: '#A6B91A',
  Dark: '#705746',
  Dragon: '#6F35FC',
  Electric: '#F7D02C',
  Fairy: '#D685AD',
  Fighting: '#C22E28',
  Fire: '#EE8130',
  Flying: '#A98FF3',
  Ghost: '#735797',
  Grass: '#7AC74C',
  Ground: '#E2BF65',
  Ice: '#96D9D6',
  Normal: '#A8A77A',
  Poison: '#A33EA1',
  Psychic: '#F95587',
  Rock: '#B6A136',
  Steel: '#B7B7CE',
  Water: '#6390F0',
};

/** Move types that aren't Pokémon types. */
export const OTHER_TYPE_COLORS: Record<string, string> = {
  Typeless: '#8c8c80',
  Varies: '#6b7280',
};

/** Badge color for any type name; unknown names get the `Varies` color. */
export function typeColor(type: string): string {
  return TYPE_COLORS[type as PokemonType] ?? OTHER_TYPE_COLORS[type] ?? OTHER_TYPE_COLORS.Varies;
}
