import { useId, useState } from 'react';
import { normalizeName } from '../data/normalize';
import type { MoveRecord } from '../data/records';
import { Panel } from '../dex/components/Panel';
import { TypeBadge } from '../dex/components/TypeBadge';
import dex from '../dex/dex.module.css';
import { findByName } from '../dex/lookups';
import type { MovePools, PoolSource } from '../game/moveRoll';
import type { MoveChoice, PokemonSheet } from '../game/pokemonSheet';
import { MOVES_KNOWN_BONUS, rankIndex } from '../rules';
import { useKnownMoves, type KnownMoveView } from './knownMoves';
import { lowAccuracyText, NEVER_MISS_TAG } from './moveTagText';
import styles from './sheet.module.css';
import type { SheetView } from './useSheet';

/** The pool sources a player can switch, with the select's label. */
const CHOICES: {
  key: keyof MoveChoice;
  label: string;
  source: (pools: MovePools) => PoolSource | null;
}[] = [
  { key: 'accuracy', label: 'Accuracy attribute', source: (p) => p.accuracySources.attribute },
  { key: 'skill', label: 'Accuracy skill', source: (p) => p.accuracySources.skill },
  { key: 'damage', label: 'Damage attribute', source: (p) => p.damageSource },
];

/** The dataset fields joined with " + ", blanks left out. */
function fields(...values: string[]): string {
  return values.filter((v) => v.trim() !== '').join(' + ');
}

/**
 * "Accuracy: Strength + Athletic (4)", or the dataset's fields for a hand roll,
 * then " (−1 Low Accuracy)" when the move has it.
 */
function accuracyText(move: MoveRecord, pools: MovePools, extraSkillDice: number): string {
  const low = pools.tags.lowAccuracy > 0 ? ` (${lowAccuracyText(pools.tags.lowAccuracy)})` : '';
  if (pools.accuracy === null) {
    return `Accuracy: ${fields(move.Accuracy1, move.Accuracy2)} (roll by hand)${low}`;
  }
  const { attribute, skill } = pools.accuracySources;
  const extra = skill && extraSkillDice > 0 ? String(extraSkillDice) : '';
  return `Accuracy: ${fields(attribute.chosen ?? '', skill?.chosen ?? '', extra)} (${pools.accuracy})${low}`;
}

/** "Damage: Strength + 2 (5, STAB)"; null for moves that deal no damage. */
function damageText(move: MoveRecord, pools: MovePools): string | null {
  if (pools.isSupport || pools.damageSource === null) return null;
  const power = String(move.Power);
  if (pools.damage === null) {
    return `Damage: ${fields(move.Damage1, move.Damage2, power)} (roll by hand)`;
  }
  const parts = fields(pools.damageSource.chosen ?? '', move.Damage2, power);
  return `Damage: ${parts} (${pools.damage}${pools.stab ? ', STAB' : ''})`;
}

function setChoice(
  sheet: PokemonSheet,
  moveId: string,
  key: keyof MoveChoice,
  value: string,
): PokemonSheet {
  return {
    ...sheet,
    moves: sheet.moves.map((m) =>
      m.moveId === moveId ? { ...m, choice: { ...m.choice, [key]: value } } : m,
    ),
  };
}

function KnownMoveItem({
  view,
  inLearnset,
  extraSkillDice,
  update,
}: {
  view: KnownMoveView;
  inLearnset: boolean;
  extraSkillDice: number;
  update: SheetView['update'];
}) {
  const headId = useId();
  const { known, move, pools } = view;
  const remove = (name: string) => (
    <button
      type="button"
      className={dex.chip}
      aria-label={`Remove ${name}`}
      onClick={() =>
        update((s) => ({ ...s, moves: s.moves.filter((m) => m.moveId !== known.moveId) }))
      }
    >
      Remove
    </button>
  );
  if (!move || !pools) {
    return (
      <li aria-labelledby={headId} className={styles.move}>
        <div className={styles.moveHead}>
          <h3 id={headId} className={styles.moveName}>
            {known.moveId}
          </h3>
          {remove(known.moveId)}
        </div>
        <p className={styles.hint}>This move isn&apos;t in the dataset any more.</p>
      </li>
    );
  }
  const name = move.Name.trim();
  const damage = damageText(move, pools);
  const choices = CHOICES.map((c) => ({ ...c, source: c.source(pools) })).filter(
    (c) => c.source && c.source.chosen !== null && c.source.options.length > 1,
  );
  return (
    <li aria-labelledby={headId} className={styles.move}>
      <div className={styles.moveHead}>
        <h3 id={headId} className={styles.moveName}>
          {name}
        </h3>
        {remove(name)}
      </div>
      <div className={styles.moveTags}>
        <TypeBadge type={move.Type} />
        <span>{move.Category}</span>
        <span>Power {String(move.Power)}</span>
        {!inLearnset && <span className={styles.tag}>Not in learnset</span>}
        {/* A reminder only: the roll doesn't apply it (Colton, 2026-12-11). */}
        {pools.tags.neverMiss && <span className={styles.tag}>{NEVER_MISS_TAG}</span>}
      </div>
      <p className={styles.moveLine}>{accuracyText(move, pools, extraSkillDice)}</p>
      {damage && <p className={styles.moveLine}>{damage}</p>}
      {choices.map(({ key, label, source }) => (
        <select
          key={key}
          className={dex.chip}
          aria-label={`${label} for ${name}`}
          value={source!.chosen!}
          onChange={(e) => {
            const value = e.target.value;
            update((s) => setChoice(s, known.moveId, key, value));
          }}
        >
          {source!.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      ))}
      <p className={styles.hint}>{move.Effect}</p>
    </li>
  );
}

/** "Add move": the learnset up to the current rank, and every move by name. Known moves are left out. */
function AddMove({
  moves,
  learnset,
  known,
  rank,
  update,
}: {
  moves: MoveRecord[];
  learnset: MoveRecord[];
  known: Set<string>;
  rank: string;
  update: SheetView['update'];
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  if (!open) {
    return (
      <button type="button" className={dex.chip} onClick={() => setOpen(true)}>
        Add move
      </button>
    );
  }
  const query = normalizeName(filter);
  const matches = (m: MoveRecord) =>
    !known.has(m._id) && (query === '' || normalizeName(m.Name).includes(query));
  const learnsetIds = new Set(learnset.map((m) => m._id));
  const fromLearnset = learnset.filter(matches);
  // Every move is a long list, so it waits for a search.
  const others = query === '' ? [] : moves.filter((m) => !learnsetIds.has(m._id) && matches(m));
  const add = (moveId: string) =>
    update((s) =>
      s.moves.some((m) => m.moveId === moveId) ? s : { ...s, moves: [...s.moves, { moveId }] },
    );
  const group = (label: string, list: MoveRecord[], empty: string) => (
    <div role="group" aria-label={label}>
      <h3 className={styles.groupHead}>{label}</h3>
      {list.length === 0 ? (
        <p className={styles.hint}>{empty}</p>
      ) : (
        <div className={styles.pickList}>
          {list.map((m) => (
            <button
              key={m._id}
              type="button"
              className={dex.chip}
              aria-label={`Add ${m.Name.trim()}`}
              onClick={() => add(m._id)}
            >
              {m.Name.trim()}
            </button>
          ))}
        </div>
      )}
    </div>
  );
  return (
    <div className={styles.picker}>
      <div className={styles.addRow}>
        <input
          className={styles.input}
          aria-label="Find a move"
          placeholder="Find a move"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <button type="button" className={dex.chip} onClick={() => setOpen(false)}>
          Done
        </button>
      </div>
      {group(`Learnset (up to ${rank})`, fromLearnset, 'No more moves to learn.')}
      {group(
        'All moves',
        others,
        query === '' ? 'Type a name to search every move.' : 'No moves match.',
      )}
    </div>
  );
}

/** Known moves with their pools, the add picker, and the move limit warning. */
export function MovesSection(view: SheetView) {
  const { sheet, species, derived, update } = view;
  const { moves, known } = useKnownMoves(view);
  const rank = rankIndex(sheet.rank);
  const learnset: MoveRecord[] = [];
  for (const learn of species.Moves) {
    if (rankIndex(learn.Learned) > rank) continue;
    const move = findByName(moves, learn.Name);
    if (move && !learnset.includes(move)) learnset.push(move);
  }
  const knownIds = new Set(sheet.moves.map((m) => m.moveId));
  const count = sheet.moves.length;

  return (
    <Panel title="Moves">
      {count > derived.maxMoves && (
        <p className={styles.over}>
          Knows {count} moves; the limit is {derived.maxMoves} (Insight + {MOVES_KNOWN_BONUS}).
        </p>
      )}
      {count === 0 ? (
        <p className={styles.hint}>No moves yet.</p>
      ) : (
        <ul aria-label="Known moves" className={styles.moveList}>
          {known.map((k) => (
            <KnownMoveItem
              key={k.known.moveId}
              view={k}
              inLearnset={learnset.some((m) => m._id === k.known.moveId)}
              extraSkillDice={derived.extraSkillDice}
              update={update}
            />
          ))}
        </ul>
      )}
      <AddMove
        moves={moves}
        learnset={learnset}
        known={knownIds}
        rank={sheet.rank}
        update={update}
      />
    </Panel>
  );
}
