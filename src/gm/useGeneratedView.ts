import { use } from 'react';
import { loadPokemon, loadPokemonIndex } from '../data/client';
import { battleBondLevel } from '../game/bond';
import { deriveSheet, type SheetDerived } from '../game/pokemonSheet';
import { POKEMON_ATTRIBUTES } from '../rules';
import { useSave } from '../save/SaveContext';
import type { SheetView } from '../sheet/useSheet';
import { useGm } from './GmContext';

/** True when attribute points are left but every attribute is at its limit (e.g. a Legendary). */
export function cappedNotice(derived: SheetDerived): boolean {
  return (
    derived.budgets.attributes.left > 0 &&
    POKEMON_ATTRIBUTES.every((a) => derived.attributes[a] >= derived.attributeCaps[a])
  );
}

/**
 * The generated Pokémon as the bundle every sheet section takes, fed from memory instead of
 * the save: no trainer, its own Battle Bond level with no party cap, and `saved: false`.
 */
export function useGeneratedView(): SheetView | null {
  const { sheet, update } = useGm();
  const { options } = useSave().data;
  const index = use(loadPokemonIndex());
  if (!sheet) return null;
  // Through the index entry for its current species, so it follows Change Form.
  const summary = index.find((s) => s.id === sheet.speciesId);
  if (!summary) return null;
  const species = use(loadPokemon(summary.file));
  const level = battleBondLevel(sheet.happiness, sheet.loyalty);
  return {
    sheet,
    species,
    derived: { ...deriveSheet(sheet, species, options.defense), battleBond: level },
    update,
    trainer: undefined,
    bond: { level, uncapped: level, inBox: false, cappedBy: null },
    updateWithTrainer: (change) =>
      update((s) => {
        const result = change(s, undefined);
        return result ? result.sheet : s;
      }),
    saved: false,
  };
}
