import type { CSSProperties } from 'react';
import type { PokemonSummary } from '../data/types';
import { Sprite } from '../dex/components/Sprite';
import type { PokemonSheet } from '../game/pokemonSheet';
import { BOX_COUNT, BOX_SLOTS } from '../rules';
import { boxName } from '../save/slots';
import styles from './box.module.css';
import { BOX_COLUMNS, MINI_SPRITE_SIZE } from './limits';

/** One tile per box (name, "N / 30", a small grid of sprites); pressing one opens it. */
export function AllBoxes({
  pokemon,
  names,
  summaries,
  onChoose,
}: {
  pokemon: PokemonSheet[];
  names: string[] | undefined;
  summaries: Map<string, PokemonSummary>;
  onChoose(box: number): void;
}) {
  return (
    <section aria-label="All boxes" className={styles.allBoxes}>
      {Array.from({ length: BOX_COUNT }, (_, box) => {
        const name = boxName(box, names);
        const bySlot = new Map(
          pokemon
            .filter((p) => p.slot.area === 'box' && p.slot.box === box)
            .map((p) => [p.slot.index, p]),
        );
        return (
          <button
            key={box}
            type="button"
            className={styles.boxTile}
            aria-label={`${name}, ${bySlot.size} / ${BOX_SLOTS}`}
            onClick={() => onChoose(box)}
          >
            <span className={styles.boxTileHead}>
              <span className={styles.boxTileName}>{name}</span>
              <span>
                {bySlot.size} / {BOX_SLOTS}
              </span>
            </span>
            <span
              className={styles.miniGrid}
              style={{ '--box-columns': BOX_COLUMNS } as CSSProperties}
            >
              {Array.from({ length: BOX_SLOTS }, (_, index) => {
                const sheet = bySlot.get(index);
                const summary = sheet && summaries.get(sheet.speciesId);
                return (
                  <span key={index} className={sheet ? styles.miniFilled : styles.miniCell}>
                    {summary && <Sprite image={summary.image} size={MINI_SPRITE_SIZE} />}
                  </span>
                );
              })}
            </span>
          </button>
        );
      })}
    </section>
  );
}
