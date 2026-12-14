import { useId } from 'react';
import type { PokemonSummary } from '../data/types';
import type { PokemonSheet } from '../game/pokemonSheet';
import { PARTY_SIZE } from '../rules';
import { displayName } from '../sheet/useSheet';
import styles from './box.module.css';
import { PARTY_SPRITE_SIZE } from './limits';
import { monLabel } from './monLabel';
import { MonSprite } from './MonSprite';

/** The party, packed in slot order, then dashed places up to six. */
export function PartyColumn({
  members,
  summaries,
}: {
  members: PokemonSheet[];
  summaries: Map<string, PokemonSummary>;
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={styles.partyColumn}>
      <h2 id={titleId} className={styles.partyTitle}>
        Party
      </h2>
      <div className={styles.party}>
        {members.map((sheet) => (
          <button
            key={sheet.uid}
            type="button"
            className={styles.pmon}
            aria-label={monLabel(sheet)}
          >
            <span className={styles.pmonText}>
              <span className={styles.rank}>{sheet.rank}</span>
              <span className={styles.nick}>{displayName(sheet)}</span>
            </span>
            <MonSprite
              sheet={sheet}
              summary={summaries.get(sheet.speciesId)}
              size={PARTY_SPRITE_SIZE}
            />
          </button>
        ))}
        {Array.from({ length: PARTY_SIZE - members.length }, (_, i) => (
          <button
            key={`empty-${i}`}
            type="button"
            className={`${styles.pmon} ${styles.pmonEmpty}`}
            aria-label={`Empty party slot ${members.length + i + 1}`}
          />
        ))}
      </div>
    </section>
  );
}
