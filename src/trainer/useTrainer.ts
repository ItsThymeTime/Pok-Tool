import { useMemo } from 'react';
import {
  deriveTrainer,
  type ChangeResult,
  type TrainerDerived,
  type TrainerSheet,
} from '../game/trainerSheet';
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

export type ApplyChange = (
  change: (t: TrainerSheet) => ChangeResult<TrainerSheet>,
) => ChangeResult<TrainerSheet>;

/**
 * Applies a refusable change: the result is worked out on the trainer shown (so a Stepper can
 * show a refusal), and when allowed the change is applied again to the latest trainer.
 */
export function applyChange({
  trainer,
  update,
}: Pick<TrainerView, 'trainer' | 'update'>): ApplyChange {
  return (change) => {
    const result = change(trainer);
    if (result.ok) {
      update((t) => {
        const latest = change(t);
        return latest.ok ? latest.sheet : t;
      });
    }
    return result;
  };
}
