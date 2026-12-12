import { useMemo } from 'react';
import { deriveTrainer, type TrainerDerived, type TrainerSheet } from '../game/trainerSheet';
import { useSave } from '../save/SaveContext';

export interface TrainerView {
  trainer: TrainerSheet;
  derived: TrainerDerived;
  update(change: (t: TrainerSheet) => TrainerSheet): void;
}

/** The save's trainer with its derived numbers, or null when there's no trainer yet. */
export function useTrainer(): TrainerView | null {
  const { data, updateTrainer } = useSave();
  const { trainer } = data;
  return useMemo(
    () => (trainer ? { trainer, derived: deriveTrainer(trainer), update: updateTrainer } : null),
    [trainer, updateTrainer],
  );
}

/** The trainer's character name, or "Trainer" while it's blank. */
export function trainerName(t: TrainerSheet): string {
  return t.name.trim() || 'Trainer';
}
