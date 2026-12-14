/**
 * Battle forms: Megas, Primal, Ultra Burst, Battle Bond Greninja and Crown, which switch on and
 * off (field list §3; design 2026-12-13). While a form is on, the sheet's `speciesId` is the form
 * and `battleForm` remembers what to go back to.
 */
import { normalizeName } from '../data/normalize';
import type { ItemRecord, PokemonRecord } from '../data/records';
import type { EvolutionFamily } from '../data/types';
import {
  BATTLE_BOND_TRANSFORM_LEVEL,
  MEGA_BY_MOVE,
  MEGA_CHARGE_COST,
  MEGA_WILL_COST,
  NEW_BATTLE_ENDS_KINDS,
  SEPARATE_TRACK_KINDS,
  STAY_MEGA_CHARGE_COST,
  SWITCH_FORMS,
  type BattleFormKind,
} from '../rules';
import { newBattle, newRound } from './combat';
import { changeSpecies } from './evolution';
import { speciesAbilities, type BattleFormState, type PokemonSheet } from './pokemonSheet';
import type { TrainerSheet } from './trainerSheet';

export interface BattleFormOption {
  formId: string;
  kind: BattleFormKind;
  /** The item it must hold, by name; null when none. */
  itemName: string | null;
  /** The move it must know, by `_id`; null when none. */
  moveId: string | null;
}

export type FormLock =
  | { reason: 'item'; itemName: string }
  | { reason: 'move'; moveId: string }
  | { reason: 'no-key-stone' }
  | { reason: 'no-charges' }
  | { reason: 'no-will' }
  | { reason: 'bond-level' }
  | { reason: 'bond-used' };

export interface FormContext {
  /** The held item's name ('' for none). */
  heldItemName: string;
  moveIds: readonly string[];
  trainer: TrainerSheet | undefined;
  currentWill: number;
  /** The Battle Bond level after the party cap. */
  battleBond: number;
  battleBondUsed: boolean;
}

/** The battle forms `speciesId` can switch into. */
export function battleFormOptions(
  speciesId: string,
  family: EvolutionFamily | undefined,
  items: readonly ItemRecord[],
): BattleFormOption[] {
  if (!family) return [];
  return family.edges
    .filter((e) => e.from === speciesId)
    .flatMap((e): BattleFormOption[] => {
      if (e.kind === 'Mega') {
        const moveId = Object.hasOwn(MEGA_BY_MOVE, e.to) ? MEGA_BY_MOVE[e.to] : null;
        return [{ formId: e.to, kind: 'mega', itemName: e.item ?? null, moveId }];
      }
      if (!Object.hasOwn(SWITCH_FORMS, e.to)) return [];
      const { kind, unlockItemId } = SWITCH_FORMS[e.to];
      const itemName =
        unlockItemId === undefined
          ? null
          : (items.find((i) => i._id === unlockItemId)?.Name ?? unlockItemId);
      return [{ formId: e.to, kind, itemName, moveId: null }];
    });
}

function missingNeed(option: BattleFormOption, ctx: FormContext): FormLock | null {
  if (
    option.itemName !== null &&
    normalizeName(ctx.heldItemName) !== normalizeName(option.itemName)
  ) {
    return { reason: 'item', itemName: option.itemName };
  }
  if (option.moveId !== null && !ctx.moveIds.includes(option.moveId)) {
    return { reason: 'move', moveId: option.moveId };
  }
  return null;
}

/** Why the switch is locked (the first thing missing), or null when it can be turned on. */
export function formLock(option: BattleFormOption, ctx: FormContext): FormLock | null {
  const need = missingNeed(option, ctx);
  if (need) return need;
  if (option.kind === 'mega') {
    if (!ctx.trainer?.keyStone.owned) return { reason: 'no-key-stone' };
    if (ctx.trainer.keyStone.charges < MEGA_CHARGE_COST) return { reason: 'no-charges' };
    if (ctx.currentWill < MEGA_WILL_COST) return { reason: 'no-will' };
  }
  if (option.kind === 'battle-bond') {
    if (ctx.battleBond < BATTLE_BOND_TRANSFORM_LEVEL) return { reason: 'bond-level' };
    if (ctx.battleBondUsed) return { reason: 'bond-used' };
  }
  return null;
}

const keepsTrackApart = (kind: BattleFormKind) => SEPARATE_TRACK_KINDS.includes(kind);

const FRESH_TRACK = { damage: 0, lethalDamage: 0, willSpent: 0, statuses: [] };

/**
 * Turns the form on. The original's build is remembered; separate-track kinds also remember its
 * HP, Will (less the Mega's Will cost) and statuses and start fresh; Battle Bond heals and counts
 * as this battle's Battle Bond. Nothing changes when a form is already on.
 */
export function switchOn(
  sheet: PokemonSheet,
  form: PokemonRecord,
  kind: BattleFormKind,
): PokemonSheet {
  if (sheet.battleForm) return sheet;
  const apart = keepsTrackApart(kind);
  const battleForm: BattleFormState = {
    kind,
    base: {
      speciesId: sheet.speciesId,
      speciesName: sheet.speciesName,
      attributePoints: { ...sheet.attributePoints },
      ability: sheet.ability,
    },
    baseTrack: apart
      ? {
          damage: sheet.damage,
          lethalDamage: sheet.lethalDamage,
          willSpent: sheet.willSpent + (kind === 'mega' ? MEGA_WILL_COST : 0),
          statuses: [...sheet.statuses],
        }
      : null,
    stayPending: false,
  };
  const abilities = speciesAbilities(form);
  const ability = abilities.includes(sheet.ability)
    ? sheet.ability
    : (abilities[0] ?? sheet.ability);
  const changed = changeSpecies(sheet, form, ability);
  const healed = apart || kind === 'battle-bond' ? FRESH_TRACK : {};
  const combat = kind === 'battle-bond' ? { ...sheet.combat, battleBondUsed: true } : sheet.combat;
  return { ...changed, ...healed, combat, battleForm };
}

/** Goes back to the original form: its build exactly, and its own HP, Will and statuses if kept. */
export function switchOff(sheet: PokemonSheet): PokemonSheet {
  if (!sheet.battleForm) return sheet;
  const { battleForm, ...rest } = sheet;
  const { base, baseTrack } = battleForm;
  return {
    ...rest,
    speciesId: base.speciesId,
    speciesName: base.speciesName,
    attributePoints: { ...base.attributePoints },
    ability: base.ability,
    ...(baseTrack ? { ...baseTrack, statuses: [...baseTrack.statuses] } : {}),
  };
}

/** The trainer with `n` Mega charges spent, or null without a Key Stone or enough charges. */
export function spendMegaCharges(
  trainer: TrainerSheet | undefined,
  n: number,
): TrainerSheet | null {
  if (!trainer?.keyStone.owned || trainer.keyStone.charges < n) return null;
  return { ...trainer, keyStone: { ...trainer.keyStone, charges: trainer.keyStone.charges - n } };
}

/** New round: resets the actions; a Mega asks to stay, or ends when there's no charge to pay. */
export function newRoundForm(
  sheet: PokemonSheet,
  trainer: TrainerSheet | undefined,
): { sheet: PokemonSheet; ended: boolean } {
  const reset = { ...sheet, combat: newRound(sheet.combat) };
  const form = reset.battleForm;
  if (form?.kind !== 'mega') return { sheet: reset, ended: false };
  if (spendMegaCharges(trainer, STAY_MEGA_CHARGE_COST)) {
    return { sheet: { ...reset, battleForm: { ...form, stayPending: true } }, ended: false };
  }
  return { sheet: switchOff(reset), ended: true };
}

/** "Yes" to Stay Mega: spends a charge and clears the question. Null when it can't. */
export function stayMega(
  sheet: PokemonSheet,
  trainer: TrainerSheet | undefined,
): { sheet: PokemonSheet; trainer: TrainerSheet } | null {
  const form = sheet.battleForm;
  if (!form?.stayPending) return null;
  const paid = spendMegaCharges(trainer, STAY_MEGA_CHARGE_COST);
  if (!paid) return null;
  return { sheet: { ...sheet, battleForm: { ...form, stayPending: false } }, trainer: paid };
}

/** New battle: ends a Mega or Ultra Burst (Colton, 2026-12-13), then resets the battle. */
export function newBattleForm(sheet: PokemonSheet): { sheet: PokemonSheet; ended: boolean } {
  const ends =
    sheet.battleForm !== undefined && NEW_BATTLE_ENDS_KINDS.includes(sheet.battleForm.kind);
  const s = ends ? switchOff(sheet) : sheet;
  return { sheet: { ...s, combat: newBattle(s.combat) }, ended: ends };
}
