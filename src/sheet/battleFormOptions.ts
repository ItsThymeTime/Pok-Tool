import { use } from 'react';
import { loadEvolutions, loadItems } from '../data/client';
import { battleFormOptions, type BattleFormOption } from '../game/battleForms';
import type { SheetView } from './useSheet';

/** The battle forms this Pokémon's species can switch into (none while a form is on). */
export function useBattleFormOptions({ sheet, species }: SheetView): BattleFormOption[] {
  const { families } = use(loadEvolutions());
  const items = use(loadItems());
  if (sheet.battleForm) return [];
  const family = families.find((f) => f.id === species.familyId);
  return battleFormOptions(species._id, family, items);
}
