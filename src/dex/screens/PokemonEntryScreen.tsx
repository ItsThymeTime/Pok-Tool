import { use, useMemo, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import {
  loadAbilities,
  loadEvolutions,
  loadMoves,
  loadPokemon,
  loadPokemonIndex,
} from '../../data/client';
import { normalizeName } from '../../data/normalize';
import type { EvolutionRecord, PokemonRecord } from '../../data/records';
import type { EvolutionEdge, PokemonSummary } from '../../data/types';
import { SWITCH_FORM_IDS } from '../../rules/forms';
import { RANKS } from '../../rules/ranks';
import { AddToBox } from '../components/AddToBox';
import { MoveChip } from '../components/MoveChip';
import { NotFound } from '../components/NotFound';
import { Panel } from '../components/Panel';
import { Sprite } from '../components/Sprite';
import { TypeBadge } from '../components/TypeBadge';
import styles from '../dex.module.css';
import { formatEvolution, layoutFamily } from '../evolution';
import { abilityHref, pokemonHref } from '../links';
import { byId, findByName } from '../lookups';

const ATTRIBUTES = ['Strength', 'Dexterity', 'Vitality', 'Special', 'Insight'] as const;
const SCAN_SPRITE_SIZE = 240;
const EVO_SPRITE_SIZE = 76;

/** A Pokédex entry: `#/dex/pokemon/<file>`. */
export function PokemonEntryScreen() {
  const { file = '' } = useParams();
  // Start every fetch the entry needs at once.
  const indexP = loadPokemonIndex();
  loadEvolutions();
  loadMoves();
  loadAbilities();
  const index = use(indexP);
  const at = index.findIndex((s) => s.file === file);
  if (at < 0) {
    return <NotFound what="Pokémon" backTo="/dex" backLabel="Back to the Pokédex" />;
  }
  return <Entry index={index} at={at} />;
}

function Entry({ index, at }: { index: PokemonSummary[]; at: number }) {
  const summary = index[at];
  const p = use(loadPokemon(summary.file));
  const prev = index[at - 1];
  const next = index[at + 1];
  return (
    <article>
      <div className="screen-title">
        <span>Pokédex entry</span>
        <small className={styles.pager}>
          {prev && (
            <Link to={pokemonHref(prev.file)} title={prev.name}>
              ◀ #{prev.dexId}
            </Link>
          )}
          {next && (
            <Link to={pokemonHref(next.file)} title={next.name}>
              #{next.dexId} ▶
            </Link>
          )}
        </small>
      </div>
      {!summary.isMega && !SWITCH_FORM_IDS.includes(summary.id) && (
        <AddToBox species={p} suggestedRank={summary.suggestedRank} />
      )}
      <div className={styles.entry}>
        <div>
          <div className={styles.scan}>
            <Sprite image={p.Image} alt={p.Name} size={SCAN_SPRITE_SIZE} />
          </div>
          <div className={styles.plate}>
            <div className={styles.plateNum}>#{p.DexID}</div>
            <h1 className={styles.plateName}>{p.Name}</h1>
            <div className={styles.plateCat}>{p.DexCategory}</div>
            {summary.types.map((t) => (
              <TypeBadge key={t} type={t} />
            ))}
          </div>
          <div className={styles.facts}>
            <div className={styles.fact}>
              <b>Height</b>
              <span>
                {p.Height.Meters} m · {p.Height.Feet} ft
              </span>
            </div>
            <div className={styles.fact}>
              <b>Weight</b>
              <span>
                {p.Weight.Kilograms} kg · {p.Weight.Pounds} lbs
              </span>
            </div>
          </div>
          {p.DexDescription && <p className={styles.flavor}>{p.DexDescription}</p>}
        </div>
        <div>
          <BaseStats p={p} />
          <Abilities p={p} />
          <Evolution p={p} index={index} />
          <Forms summary={summary} index={index} />
          <Learnset p={p} />
        </div>
      </div>
    </article>
  );
}

function BaseStats({ p }: { p: PokemonRecord }) {
  const dots = Math.max(...ATTRIBUTES.map((a) => p[`Max${a}`]));
  return (
    <Panel title="Base stats">
      <div className={styles.statHead}>
        <span className={styles.hp}>Base HP {p.BaseHP}</span>
        <span className={styles.rankTag}>Suggested rank: {p.RecommendedRank}</span>
        {p.Legendary && <span className={`${styles.chip} ${styles.chipOn}`}>Legendary</span>}
        {p.GoodStarter && <span className={`${styles.chip} ${styles.chipOn}`}>Good starter</span>}
      </div>
      {ATTRIBUTES.map((a) => {
        const base = p[a];
        const max = p[`Max${a}`];
        return (
          <div
            key={a}
            className={styles.attr}
            role="meter"
            aria-label={`${a} ${base} of ${max}`}
            aria-valuenow={base}
            aria-valuemin={0}
            aria-valuemax={max}
          >
            <span className={styles.attrName}>{a}</span>
            <span className={styles.dots} aria-hidden="true">
              {Array.from({ length: dots }, (_, i) => (
                <span
                  key={i}
                  className={`${styles.dot} ${i < base ? styles.dotBase : i < max ? styles.dotMax : ''}`}
                />
              ))}
            </span>
            <span className={styles.attrVal}>
              {base} / {max}
            </span>
          </div>
        );
      })}
      <p className={styles.note}>● base score · ◍ can be trained up to the limit</p>
    </Panel>
  );
}

const ABILITY_SLOTS = [
  { field: 'Ability1', tag: null },
  { field: 'Ability2', tag: null },
  { field: 'HiddenAbility', tag: 'Hidden' },
  { field: 'EventAbilities', tag: 'Event' },
] as const;

function Abilities({ p }: { p: PokemonRecord }) {
  const abilities = use(loadAbilities());
  return (
    <Panel title="Abilities">
      {ABILITY_SLOTS.filter(({ field }) => p[field]).map(({ field, tag }) => {
        const name = p[field];
        const ability = findByName(abilities, name);
        return (
          <details key={field} className={styles.ability}>
            <summary>
              <b>{ability?.Name ?? name}</b>
              {tag && <span className={styles.tag}>{tag}</span>}
            </summary>
            {ability ? (
              <>
                <p>{ability.Effect}</p>
                <Link to={abilityHref(ability._id)}>Ability page</Link>
              </>
            ) : (
              <p>This ability isn&apos;t in the Pokédex data.</p>
            )}
          </details>
        );
      })}
    </Panel>
  );
}

function MethodLabel({ edge, from }: { edge: EvolutionEdge; from?: string }) {
  const { method, speed, details } = formatEvolution(edge);
  return (
    <span className={styles.evoMethod}>
      {from && <span>From {from}:</span>}
      <span>{method}</span>
      {speed && <span>Speed: {speed}</span>}
      {details.map((d) => (
        <span key={d}>{d}</span>
      ))}
    </span>
  );
}

function rawEdge(e: EvolutionRecord): EvolutionEdge {
  return {
    from: '',
    to: '',
    kind: e.Kind,
    speed: e.Speed,
    item: e.Item,
    stat: e.Stat,
    value: e.Value === undefined ? undefined : String(e.Value),
    special: e.Special,
  };
}

function Evolution({ p, index }: { p: PokemonRecord; index: PokemonSummary[] }) {
  const { families } = use(loadEvolutions());
  const summaries = byId(index);
  const family = families.find((f) => f.id === p.familyId);
  // Evolutions naming a Pokémon the data doesn't have (the build drops those links).
  const known = useMemo(() => new Set(index.map((s) => normalizeName(s.name))), [index]);
  const missing = p.Evolutions.filter((e) => {
    const other = e.To ?? e.From;
    return other !== undefined && !known.has(normalizeName(other));
  });
  const stages = family && family.members.length > 1 ? layoutFamily(family) : [];
  const name = (id: string) => summaries.get(id)?.name ?? id;

  let body: ReactNode;
  if (stages.length === 0 && missing.length === 0) {
    body = <p className={styles.note}>Does not evolve.</p>;
  } else {
    body = (
      <>
        {stages.length > 0 && (
          <ol className={styles.evo}>
            {stages.map((stage, i) => {
              const previous = new Set(i > 0 ? stages[i - 1].map((n) => n.id) : []);
              return (
                <li key={stage[0].id} className={styles.evoStage}>
                  {stage.map((node) => (
                    <div key={node.id} className={styles.evoNode}>
                      {i > 0 &&
                        node.incoming.map((e) => (
                          <MethodLabel
                            key={e.from}
                            edge={e}
                            from={previous.has(e.from) ? undefined : name(e.from)}
                          />
                        ))}
                      <EvoMember id={node.id} current={node.id === p._id} summaries={summaries} />
                    </div>
                  ))}
                </li>
              );
            })}
          </ol>
        )}
        {missing.length > 0 && (
          <ul className={styles.evoMissing}>
            {missing.map((e) => (
              <li key={`${e.To ?? e.From}`}>
                <span>{e.To ? 'Evolves into' : 'Evolves from'}</span>
                <span className={styles.evoMissingName}>{e.To ?? e.From}</span>
                <MethodLabel edge={rawEdge(e)} />
                <span className={styles.note}>(not in the Pokédex data)</span>
              </li>
            ))}
          </ul>
        )}
      </>
    );
  }
  return <Panel title="Evolution">{body}</Panel>;
}

function EvoMember({
  id,
  current,
  summaries,
}: {
  id: string;
  current: boolean;
  summaries: Map<string, PokemonSummary>;
}) {
  const s = summaries.get(id);
  if (!s) return <span className={styles.evoMon}>{id}</span>;
  return (
    <Link
      to={pokemonHref(s.file)}
      className={current ? `${styles.evoMon} ${styles.evoCurrent}` : styles.evoMon}
      aria-current={current ? 'page' : undefined}
    >
      <Sprite image={s.image} size={EVO_SPRITE_SIZE} />
      {s.name}
    </Link>
  );
}

function Forms({ summary, index }: { summary: PokemonSummary; index: PokemonSummary[] }) {
  const forms = index.filter((s) => s.number === summary.number && s.id !== summary.id);
  if (forms.length === 0) return null;
  return (
    <Panel title="Forms">
      <div className={styles.forms}>
        {forms.map((s) => (
          <Link key={s.id} to={pokemonHref(s.file)} className={styles.evoMon}>
            <Sprite image={s.image} size={EVO_SPRITE_SIZE} />
            {s.name}
          </Link>
        ))}
      </div>
    </Panel>
  );
}

function Learnset({ p }: { p: PokemonRecord }) {
  const moves = use(loadMoves());
  return (
    <Panel title="Learnable moves">
      <div className={styles.learnset}>
        {RANKS.map((rank) => {
          const seen = new Set<string>();
          const learns = p.Moves.filter((m) => {
            const key = m.Name.trim().toLowerCase();
            if (m.Learned !== rank || seen.has(key)) return false;
            seen.add(key);
            return true;
          });
          if (learns.length === 0) return null;
          return (
            <div key={rank} className={styles.learnRank} role="group" aria-label={rank}>
              <span className={styles.rankTag}>{rank}</span>
              <div className={styles.learnMoves}>
                {learns.map((m) => (
                  <MoveChip key={m.Name} name={m.Name} move={findByName(moves, m.Name)} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
