import { use, useId } from 'react';
import { loadPokemonIndex } from '../data/client';
import dex from '../dex/dex.module.css';
import type { StatMode } from '../game/generatorBuild';
import { RANKS, type Rank } from '../rules';
import sheet from '../sheet/sheet.module.css';
import { matchSpecies, useGm } from './GmContext';
import styles from './gm.module.css';

const MODES: { mode: StatMode; label: string }[] = [
  { mode: 'random', label: 'Random' },
  { mode: 'optimized', label: 'Optimized' },
];

/** The two optional inputs (blank means random), the stat mode and Generate. */
export function GeneratorForm() {
  const gm = useGm();
  const index = use(loadPokemonIndex());
  const pokemonId = useId();
  const listId = useId();
  const rankId = useId();
  const unknown = matchSpecies(index, gm.speciesQuery) === undefined;

  return (
    <form
      className={styles.form}
      aria-label="Generate a Pokémon"
      onSubmit={(e) => {
        e.preventDefault();
        if (!unknown) void gm.generate();
      }}
    >
      <div className={styles.inputs}>
        <label className={styles.field} htmlFor={pokemonId}>
          <span>Pokémon</span>
          <input
            id={pokemonId}
            className={sheet.input}
            list={listId}
            placeholder="Any Pokémon"
            autoComplete="off"
            value={gm.speciesQuery}
            onChange={(e) => gm.setSpeciesQuery(e.target.value)}
          />
          <datalist id={listId}>
            {index.map((s) => (
              <option key={s.id} value={s.name} />
            ))}
          </datalist>
        </label>
        <label className={styles.field} htmlFor={rankId}>
          <span>Rank</span>
          <select
            id={rankId}
            className={dex.chip}
            value={gm.rank ?? ''}
            onChange={(e) => gm.setRank(e.target.value === '' ? null : (e.target.value as Rank))}
          >
            <option value="">Any rank</option>
            {RANKS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={styles.modes} role="group" aria-label="Stats">
        <span>Stats</span>
        {MODES.map(({ mode, label }) => (
          <button
            key={mode}
            type="button"
            className={gm.mode === mode ? `${dex.chip} ${dex.chipOn}` : dex.chip}
            aria-pressed={gm.mode === mode}
            onClick={() => gm.setMode(mode)}
          >
            {label}
          </button>
        ))}
      </div>
      {unknown && (
        <p className={sheet.hint}>No Pokémon called &quot;{gm.speciesQuery.trim()}&quot;.</p>
      )}
      <button type="submit" className={`${dex.chip} ${dex.chipOn}`} disabled={unknown}>
        Generate
      </button>
    </form>
  );
}
