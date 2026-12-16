import { normalizeName } from '../data/normalize';
import type { PokemonSheet } from '../game/pokemonSheet';
import type { ItemRef, TrainerSheet } from '../game/trainerSheet';
import type { ExportContent, PortablePokemon } from './file';

/**
 * The dataset Name for every `_id` an export uses, so tools built on the same dataset can
 * read it. Import doesn't need them.
 */
export type ExportNames = Record<
  'species' | 'moves' | 'abilities' | 'items' | 'natures',
  Record<string, string>
>;

export interface NamedRecord {
  _id: string;
  Name: string;
}

export type NamedDataset = Record<keyof ExportNames, NamedRecord[]>;

function contents(content: ExportContent): {
  pokemon: (PokemonSheet | PortablePokemon)[];
  trainer?: TrainerSheet;
} {
  switch (content.kind) {
    case 'pokemon':
      return { pokemon: [content.data] };
    case 'trainer':
      return { pokemon: [], trainer: content.data };
    case 'save':
      return { pokemon: content.data.pokemon, trainer: content.data.trainer };
  }
}

/** Names for everything the export refers to. Ids the dataset doesn't have are left out. */
export function collectNames(content: ExportContent, dataset: NamedDataset): ExportNames {
  const names: ExportNames = { species: {}, moves: {}, abilities: {}, items: {}, natures: {} };
  const byId = (kind: keyof ExportNames) => new Map(dataset[kind].map((r) => [r._id, r.Name]));
  const known = {
    species: byId('species'),
    moves: byId('moves'),
    items: byId('items'),
    natures: byId('natures'),
  };
  const add = (kind: keyof typeof known, id: string | null, fallback?: string) => {
    const name = (id !== null ? known[kind].get(id) : undefined) ?? fallback;
    if (id !== null && name !== undefined) names[kind][id] = name;
  };
  const addItem = (item: ItemRef | null) => {
    if (item?.kind === 'item') add('items', item.itemId);
  };
  // Sheets keep abilities by name.
  const abilities = new Map(dataset.abilities.map((a) => [normalizeName(a.Name), a]));
  const addAbility = (name: string) => {
    const ability = abilities.get(normalizeName(name));
    if (ability) names.abilities[ability._id] = ability.Name;
  };

  const { pokemon, trainer } = contents(content);
  for (const sheet of pokemon) {
    add('species', sheet.speciesId, sheet.speciesName);
    addAbility(sheet.ability);
    add('natures', sheet.natureId);
    addItem(sheet.heldItem);
    for (const { moveId } of sheet.moves) add('moves', moveId);
    for (const [id, build] of Object.entries(sheet.formBuilds ?? {})) {
      add('species', id);
      addAbility(build.ability);
    }
    if (sheet.battleForm) {
      const { base } = sheet.battleForm;
      add('species', base.speciesId, base.speciesName);
      addAbility(base.ability);
    }
  }
  if (trainer) {
    add('natures', trainer.natureId);
    for (const { item } of [...trainer.bigPocket, ...trainer.smallPocket]) addItem(item);
  }
  return names;
}
