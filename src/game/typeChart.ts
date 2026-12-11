import { TYPE_CHART } from '../rules';
import { POKEMON_TYPES, type PokemonType } from '../theme/typeColors';

export type Matchup = 'extremely' | 'super' | 'notVery' | 'mostlyIneffective' | 'immune';

/** Groups every attacking type by how it fares against a defender with these types. */
export function defensiveProfile(types: string[]): Record<Matchup, PokemonType[]> {
  const result: Record<Matchup, PokemonType[]> = {
    extremely: [],
    super: [],
    notVery: [],
    mostlyIneffective: [],
    immune: [],
  };
  const defenders = types.filter((t): t is PokemonType => (POKEMON_TYPES as readonly string[]).includes(t));
  for (const attacker of POKEMON_TYPES) {
    const chart = TYPE_CHART[attacker];
    if (defenders.some((d) => chart.noEffect.includes(d))) {
      result.immune.push(attacker);
      continue;
    }
    let count = 0;
    for (const d of defenders) {
      if (chart.superEffective.includes(d)) count += 1;
      if (chart.notVeryEffective.includes(d)) count -= 1;
    }
    if (count > 1) result.extremely.push(attacker);
    else if (count === 1) result.super.push(attacker);
    else if (count < -1) result.mostlyIneffective.push(attacker);
    else if (count === -1) result.notVery.push(attacker);
  }
  return result;
}
