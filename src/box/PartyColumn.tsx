import { useId } from 'react';
import type { PokemonSummary } from '../data/types';
import type { PokemonSheet } from '../game/pokemonSheet';
import { PARTY_SIZE } from '../rules';
import { displayName } from '../sheet/useSheet';
import styles from './box.module.css';
import { PARTY_SPRITE_SIZE } from './limits';
import { monLabel } from './monLabel';
import { MonSprite } from './MonSprite';
import { dropTarget, slotButton, type SlotActions } from './slotActions';

/**
 * The party, packed in slot order, then dashed places up to six. A drop on the
 * list itself (not on a member) joins the end of the party.
 */
export function PartyColumn({
  members,
  summaries,
  actions,
}: {
  members: PokemonSheet[];
  summaries: Map<string, PokemonSummary>;
  actions: SlotActions;
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={styles.partyColumn}>
      <h2 id={titleId} className={styles.partyTitle}>
        Party
      </h2>
      <ul className={styles.party} {...dropTarget(actions, { area: 'party', index: PARTY_SIZE })}>
        {members.map((sheet, index) => (
          <li key={sheet.uid}>
            <button
              className={styles.pmon}
              aria-label={monLabel(sheet)}
              {...slotButton(actions, { area: 'party', index }, sheet)}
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
          </li>
        ))}
        {Array.from({ length: PARTY_SIZE - members.length }, (_, i) => {
          const index = members.length + i;
          return (
            <li key={`empty-${index}`}>
              <button
                className={`${styles.pmon} ${styles.pmonEmpty}`}
                aria-label={`Empty party slot ${index + 1}`}
                {...slotButton(actions, { area: 'party', index }, undefined)}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
