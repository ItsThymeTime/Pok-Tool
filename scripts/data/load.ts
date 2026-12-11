import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import type { z } from 'zod';
import {
  abilitySchema,
  itemSchema,
  moveSchema,
  natureSchema,
  pokemonSchema,
  type RawAbility,
  type RawItem,
  type RawMove,
  type RawNature,
  type RawPokemon,
} from './schemas.ts';

export interface Dataset {
  pokemon: RawPokemon[];
  moves: RawMove[];
  abilities: RawAbility[];
  items: RawItem[];
  natures: RawNature[];
}

/** A dataset file that can't be parsed or doesn't match its schema. */
export class DatasetError extends Error {
  constructor(file: string, detail: string) {
    super(`${file}: ${detail}`);
    this.name = 'DatasetError';
  }
}

function loadFolder<T>(root: string, folder: string, schema: z.ZodType<T>): T[] {
  const dir = path.join(root, folder);
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => {
      const file = path.join(dir, f);
      let json: unknown;
      try {
        json = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
      } catch (e) {
        throw new DatasetError(file, `invalid JSON (${(e as Error).message})`);
      }
      const parsed = schema.safeParse(json);
      if (!parsed.success) {
        const issues = parsed.error.issues
          .map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)
          .join('; ');
        throw new DatasetError(file, issues);
      }
      return parsed.data;
    });
}

/** Load and validate the dataset's v3.0 folder. */
export function loadDataset(root: string): Dataset {
  return {
    pokemon: loadFolder(root, 'Pokedex', pokemonSchema),
    moves: loadFolder(root, 'Moves', moveSchema),
    abilities: loadFolder(root, 'Abilities', abilitySchema),
    items: loadFolder(root, 'Items', itemSchema),
    natures: loadFolder(root, 'Natures', natureSchema),
  };
}
