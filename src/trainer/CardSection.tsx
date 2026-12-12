import { useId, useState } from 'react';
import { Panel } from '../dex/components/Panel';
import dex from '../dex/dex.module.css';
import { setMoney } from '../game/trainerSheet';
import { AGE_GROUPS, RANKS, type AgeGroup, type Rank } from '../rules';
import sheet from '../sheet/sheet.module.css';
import { PictureField } from './PictureField';
import styles from './trainer.module.css';
import type { TrainerView } from './useTrainer';

/** A whole-number money input: blank or invalid text changes nothing; never below 0. */
function Money({ trainer, update }: Pick<TrainerView, 'trainer' | 'update'>) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <>
      <label htmlFor={id}>Money</label>
      <input
        id={id}
        type="number"
        min={0}
        step={1}
        className={`${sheet.input} ${sheet.short}`}
        value={draft ?? trainer.money}
        onChange={(e) => {
          const text = e.target.value;
          setDraft(text);
          const n = Number(text);
          if (text.trim() === '' || !Number.isFinite(n)) return;
          update((t) => setMoney(t, n));
        }}
        onBlur={() => setDraft(null)}
      />
    </>
  );
}

/** Character name, player name, rank, age, money and League / Trainer's Licence. */
export function CardSection({ trainer, update }: TrainerView) {
  const ids = { name: useId(), player: useId(), rank: useId(), age: useId(), league: useId() };
  return (
    <Panel title="Trainer's card">
      <PictureField trainer={trainer} update={update} />
      <div className={`${sheet.fields} ${styles.stackedFields}`}>
        <label htmlFor={ids.name}>Character name</label>
        <input
          id={ids.name}
          className={sheet.input}
          value={trainer.name}
          onChange={(e) => {
            const name = e.target.value;
            update((t) => ({ ...t, name }));
          }}
        />

        <label htmlFor={ids.player}>Player name</label>
        <input
          id={ids.player}
          className={sheet.input}
          value={trainer.playerName}
          onChange={(e) => {
            const playerName = e.target.value;
            update((t) => ({ ...t, playerName }));
          }}
        />

        <label htmlFor={ids.rank}>Rank</label>
        <select
          id={ids.rank}
          className={dex.chip}
          value={trainer.rank}
          onChange={(e) => {
            const rank = e.target.value as Rank;
            update((t) => ({ ...t, rank }));
          }}
        >
          {RANKS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>

        <label htmlFor={ids.age}>Age</label>
        <select
          id={ids.age}
          className={dex.chip}
          value={trainer.age}
          onChange={(e) => {
            const age = e.target.value as AgeGroup;
            update((t) => ({ ...t, age }));
          }}
        >
          {AGE_GROUPS.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>

        <Money trainer={trainer} update={update} />

        <label htmlFor={ids.league}>League / Trainer&apos;s Licence</label>
        <input
          id={ids.league}
          className={sheet.input}
          value={trainer.league}
          onChange={(e) => {
            const league = e.target.value;
            update((t) => ({ ...t, league }));
          }}
        />
      </div>
    </Panel>
  );
}
