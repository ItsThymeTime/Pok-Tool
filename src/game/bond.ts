import { BATTLE_BOND_LEVELS } from '../rules';
import { partyMembers } from '../save/slots';
import type { PokemonSheet } from './pokemonSheet';

/** The highest Battle Bond level whose Happiness and Loyalty minimums are both met, or 0. */
export function battleBondLevel(happiness: number, loyalty: number): number {
  let best = 0;
  for (const b of BATTLE_BOND_LEVELS) {
    if (happiness >= b.happiness && loyalty >= b.loyalty && b.level > best) best = b.level;
  }
  return best;
}

/** A Pokémon's Battle Bond level after the party cap (field list §1, p.614). */
export interface BondStanding {
  level: number;
  /** Its own level, before the cap. */
  uncapped: number;
  inBox: boolean;
  /** The party's holder, when this one is capped below it. */
  cappedBy: string | null;
}

const levelOf = (p: PokemonSheet) => battleBondLevel(p.happiness, p.loyalty);

/** Party uids at the top level, in party order; [] when nobody has a level. */
export function bondTies(pokemon: readonly PokemonSheet[]): string[] {
  const party = partyMembers(pokemon);
  const top = Math.max(0, ...party.map(levelOf));
  return top === 0 ? [] : party.filter((p) => levelOf(p) === top).map((p) => p.uid);
}

/**
 * Who holds the party's top level: the lead when it's tied at the top, else the first party
 * Pokémon there (builder's call). Null when nobody has a level.
 */
export function bondHolder(
  pokemon: readonly PokemonSheet[],
  lead: string | null,
): { uid: string; level: number } | null {
  const ties = bondTies(pokemon);
  if (ties.length === 0) return null;
  const uid = lead !== null && ties.includes(lead) ? lead : ties[0];
  const holder = pokemon.find((p) => p.uid === uid)!;
  return { uid, level: levelOf(holder) };
}

/**
 * Every Pokémon's standing. Only one party Pokémon holds the top level; the rest of the party is
 * capped one below it. Boxed Pokémon keep their own level.
 */
export function bondStandings(
  pokemon: readonly PokemonSheet[],
  lead: string | null,
): Record<string, BondStanding> {
  const holder = bondHolder(pokemon, lead);
  const cap = holder ? Math.max(0, holder.level - 1) : 0;
  const out: Record<string, BondStanding> = {};
  for (const p of pokemon) {
    const uncapped = levelOf(p);
    const inBox = p.slot.area !== 'party';
    const capped = !inBox && holder !== null && p.uid !== holder.uid && uncapped > cap;
    out[p.uid] = {
      level: capped ? cap : uncapped,
      uncapped,
      inBox,
      cappedBy: capped ? holder.uid : null,
    };
  }
  return out;
}
