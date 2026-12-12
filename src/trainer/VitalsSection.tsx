import { Panel } from '../dex/components/Panel';
import { stepTrainerTrack } from '../game/trainerSheet';
import { useSave } from '../save/SaveContext';
import { Stepper } from '../sheet/Stepper';
import type { TrainerView } from './useTrainer';

/** Current HP (and Lethal damage, when the option is on) and Will. */
export function VitalsSection({ trainer, derived, update }: TrainerView) {
  const { options } = useSave().data;
  const track =
    (field: 'damage' | 'lethalDamage' | 'willSpent', direction: 1 | -1) => (delta: 1 | -1) =>
      update((t) => stepTrainerTrack(t, field, direction * delta));
  return (
    <Panel title="HP and Will">
      {/* HP and Will are stored as damage taken and Will spent, so − adds to them. */}
      <Stepper
        label="HP"
        value={`${derived.currentHp}/${derived.maxHp}`}
        onStep={track('damage', -1)}
      />
      {options.lethalDamage && (
        <Stepper
          label="Lethal damage"
          value={trainer.lethalDamage}
          onStep={track('lethalDamage', 1)}
        />
      )}
      <Stepper
        label="Will"
        value={`${derived.currentWill}/${derived.maxWill}`}
        onStep={track('willSpent', -1)}
      />
    </Panel>
  );
}
