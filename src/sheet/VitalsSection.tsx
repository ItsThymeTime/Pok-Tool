import { Panel } from '../dex/components/Panel';
import { clampTrack } from '../game/pokemonSheet';
import { useSave } from '../save/SaveContext';
import { Stepper } from './Stepper';
import type { SheetView } from './useSheet';

/** Current HP (and Lethal damage, when the option is on) and Will. */
export function VitalsSection({ sheet, species, derived, update }: SheetView) {
  const { options } = useSave().data;
  const track =
    (field: 'damage' | 'lethalDamage' | 'willSpent', direction: 1 | -1) => (delta: 1 | -1) =>
      update((s) => clampTrack(s, field, s[field] + direction * delta, species, options.defense));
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
          value={sheet.lethalDamage}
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
