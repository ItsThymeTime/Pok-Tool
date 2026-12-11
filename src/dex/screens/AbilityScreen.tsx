import { use } from 'react';
import { useParams } from 'react-router';
import { loadAbilities, loadAbilityHolders, loadPokemonIndex } from '../../data/client';
import type { AbilitySlot } from '../../data/types';
import { NotFound } from '../components/NotFound';
import { Panel } from '../components/Panel';
import { PokemonCard } from '../components/PokemonCard';
import styles from '../dex.module.css';
import { byId } from '../lookups';

/** Slots worth marking on a holder; a Pokémon with the ability in several slots shows the first match. */
const NOTABLE_SLOTS: [AbilitySlot, string][] = [
  ['event', 'Event'],
  ['hidden', 'Hidden'],
];

/** An ability: `#/dex/abilities/<id>`, with every Pokémon that has it. */
export function AbilityScreen() {
  const { id = '' } = useParams();
  const abilitiesP = loadAbilities();
  loadAbilityHolders();
  loadPokemonIndex();
  const ability = byId(use(abilitiesP)).get(id);
  if (!ability) {
    return <NotFound what="ability" backTo="/dex/abilities" backLabel="Back to abilities" />;
  }

  const holders = use(loadAbilityHolders())[ability._id] ?? [];
  const index = use(loadPokemonIndex());
  const slotsOf = new Map<string, Set<AbilitySlot>>();
  for (const h of holders) {
    if (!slotsOf.has(h.pokemonId)) slotsOf.set(h.pokemonId, new Set());
    slotsOf.get(h.pokemonId)!.add(h.slot);
  }
  const pokemon = index.filter((p) => slotsOf.has(p.id));

  return (
    <article>
      <div className="screen-title">
        <span>Ability</span>
      </div>
      <div className={styles.plate}>
        <h1 className={styles.plateName}>{ability.Name}</h1>
      </div>
      <Panel title="Effect">
        <p className={styles.text}>{ability.Effect}</p>
      </Panel>
      {ability.Description && <p className={styles.flavor}>{ability.Description}</p>}
      <Panel title="Pokémon with this ability">
        <p className={styles.count}>{pokemon.length} Pokémon</p>
        {pokemon.length === 0 ? (
          <p className={styles.note}>No Pokémon have this ability.</p>
        ) : (
          <ul className={styles.grid}>
            {pokemon.map((p) => {
              const slots = slotsOf.get(p.id)!;
              const tag = NOTABLE_SLOTS.find(([slot]) => slots.has(slot))?.[1];
              return (
                <li key={p.id}>
                  <PokemonCard pokemon={p} tag={tag && <span className={styles.tag}>{tag}</span>} />
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </article>
  );
}
