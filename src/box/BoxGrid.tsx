import type { CSSProperties } from 'react';
import type { PokemonSummary } from '../data/types';
import type { PokemonSheet } from '../game/pokemonSheet';
import { BOX_SLOTS } from '../rules';
import styles from './box.module.css';
import { BOX_COLUMNS, CELL_SPRITE_SIZE } from './limits';
import { monLabel } from './monLabel';
import { MonSprite } from './MonSprite';

/** One box: ◀ name ▶, then its slots as a grid. */
export function BoxGrid({
  name,
  pokemon,
  summaries,
  onPrevious,
  onNext,
}: {
  name: string;
  /** The Pokémon in this box. */
  pokemon: PokemonSheet[];
  summaries: Map<string, PokemonSummary>;
  onPrevious(): void;
  onNext(): void;
}) {
  const bySlot = new Map(pokemon.map((p) => [p.slot.index, p]));
  return (
    <section aria-label={name} className={styles.boxColumn}>
      <div className={styles.boxhead}>
        <button
          type="button"
          className={styles.arrow}
          aria-label="Previous box"
          onClick={onPrevious}
        >
          ◀
        </button>
        <h2 className={styles.boxname}>{name}</h2>
        <button type="button" className={styles.arrow} aria-label="Next box" onClick={onNext}>
          ▶
        </button>
      </div>
      <div className={styles.grid} style={{ '--box-columns': BOX_COLUMNS } as CSSProperties}>
        {Array.from({ length: BOX_SLOTS }, (_, index) => {
          const sheet = bySlot.get(index);
          return sheet ? (
            <button key={index} type="button" className={styles.cell} aria-label={monLabel(sheet)}>
              <MonSprite
                sheet={sheet}
                summary={summaries.get(sheet.speciesId)}
                size={CELL_SPRITE_SIZE}
              />
            </button>
          ) : (
            <button
              key={index}
              type="button"
              className={styles.cell}
              aria-label={`Empty slot ${index + 1}`}
            />
          );
        })}
      </div>
    </section>
  );
}
