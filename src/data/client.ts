/**
 * Loads the app's data files (built into public/data/ by `npm run build:data`).
 * Each file is fetched once; screens read the cached promise with React's `use()`.
 */
import type {
  AbilityRecord,
  DataMeta,
  EvolutionsFile,
  ItemRecord,
  MoveRecord,
  NatureRecord,
  PokemonRecord,
} from './records.ts';
import type { AbilityHolder, MoveLearner, PokemonSummary } from './types.ts';

/** The community Pokérole Dataset on GitHub (the `Pokerole-Data` submodule). */
export const DATASET_REPO = 'https://github.com/Pokerole-Software-Development/Pokerole-Data';
const DATASET_RAW = 'https://raw.githubusercontent.com/Pokerole-Software-Development/Pokerole-Data';

const cache = new Map<string, Promise<unknown>>();

export function loadJson<T>(file: string): Promise<T> {
  let promise = cache.get(file) as Promise<T> | undefined;
  if (!promise) {
    promise = fetch(`${import.meta.env.BASE_URL}data/${file}`).then((res) => {
      if (!res.ok) throw new Error(`Couldn't load ${file} (${res.status})`);
      return res.json() as Promise<T>;
    });
    // A failure stays cached, so re-renders can't refetch in a loop, until clearDataCache().
    promise.catch(() => {});
    cache.set(file, promise);
  }
  return promise;
}

/** Drop every cached file, failures included, so the next calls fetch again (Retry, tests). */
export function clearDataCache(): void {
  cache.clear();
}

export const loadMeta = () => loadJson<DataMeta>('meta.json');
export const loadPokemonIndex = () => loadJson<PokemonSummary[]>('pokemon-index.json');
export const loadPokemon = (file: string) => loadJson<PokemonRecord>(`pokemon/${file}.json`);
export const loadMoves = () => loadJson<MoveRecord[]>('moves.json');
export const loadAbilities = () => loadJson<AbilityRecord[]>('abilities.json');
export const loadMoveLearners = () => loadJson<Record<string, MoveLearner[]>>('move-learners.json');
export const loadAbilityHolders = () =>
  loadJson<Record<string, AbilityHolder[]>>('ability-holders.json');
export const loadEvolutions = () => loadJson<EvolutionsFile>('evolutions.json');
export const loadItems = () => loadJson<ItemRecord[]>('items.json');
export const loadNatures = () => loadJson<NatureRecord[]>('natures.json');

/**
 * Book sprites that are wrong in the dataset (a copy of another Pokémon's art),
 * mapped to a correct image. Remove an entry once Pokerole-Data fixes the file.
 */
export const BOOK_SPRITE_FIXES: Record<string, string> = {
  // BookSprites/egg.png is Alolan Exeggutor, and there's no Book egg.
  'egg.png': 'HomeSprites/egg.png',
  // BookSprites/sceptile-mega-form.png is regular Sceptile; the Mega's Book art is sceptilemega.png.
  'sceptile-mega-form.png': 'BookSprites/sceptilemega.png',
};

/** Book sprite URL, pinned to the dataset commit the data was built from. */
export function spriteUrl(sha: string, image: string): string {
  const path = BOOK_SPRITE_FIXES[image] ?? `BookSprites/${encodeURIComponent(image)}`;
  return `${DATASET_RAW}/${sha}/images/${path}`;
}
