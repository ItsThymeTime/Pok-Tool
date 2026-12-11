import { createContext, useContext } from 'react';
import type { DiceRoll } from '../game/dice';

/** A roll set up by another screen, e.g. a sheet's "Strength + Brawl". */
export interface RollPreset {
  pool: number;
  required?: number;
  /** Shown above the roller, and used as the history label. */
  label?: string;
}

export interface HistoryEntry {
  id: number;
  roll: DiceRoll;
  label: string;
}

export interface DiceState {
  isOpen: boolean;
  /** The latest preset passed to `open`, or null. */
  preset: RollPreset | null;
  /** Changes with every preset passed to `open`, so the roller can start fresh for it. */
  presetId: number;
  /** Open the drawer. With a preset, the roller is set up for it. */
  open(preset?: RollPreset): void;
  /** Close the drawer and give focus back to whatever opened it. */
  close(): void;
  toggle(): void;
  /** Rolls this session, newest first. */
  history: HistoryEntry[];
  record(roll: DiceRoll, label: string): void;
  clearHistory(): void;
}

export const DiceContext = createContext<DiceState | null>(null);

/** The dice drawer and its history. Phase 3's sheets call `open(preset)` to roll a pool. */
export function useDice(): DiceState {
  const dice = useContext(DiceContext);
  if (!dice) throw new Error('useDice() needs a <DiceProvider> above it');
  return dice;
}
