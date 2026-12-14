import type { EvolutionEdge } from '../../src/data/types.ts';

/**
 * A correction to one evolution edge in the dataset. Remove it once the dataset is fixed
 * upstream: the build warns `stale-fix` when the edge no longer looks like `when`.
 */
export interface EvolutionFix {
  from: string;
  to: string;
  /** The fix applies only while the edge still has these values. */
  when: Partial<EvolutionEdge>;
  /** Edges that replace it. */
  replace: EvolutionEdge[];
  why: string;
}

/** Decided by Colton, 2026-12-11 and 2026-12-14 (field list §3, "Dataset fixes the app applies"). */
export const EVOLUTION_FIXES: readonly EvolutionFix[] = [
  {
    from: 'latios',
    to: 'latios-mega-form',
    when: { item: 'Latiasite' },
    replace: [{ from: 'latios', to: 'latios-mega-form', kind: 'Mega', item: 'Latiosite' }],
    why: "Latios's Mega uses Latiosite; the dataset says Latiasite.",
  },
  {
    from: 'necrozma',
    to: 'necrozma-ultra-burst-form',
    when: { kind: 'Special' },
    replace: [
      { from: 'necrozma-dusk-mane-form', to: 'necrozma-ultra-burst-form', kind: 'Special' },
      { from: 'necrozma-dawn-wings-form', to: 'necrozma-ultra-burst-form', kind: 'Special' },
    ],
    why: 'Ultra Burst comes from Dusk Mane and Dawn Wings; the dataset links it from Necrozma.',
  },
  {
    from: 'kirlia',
    to: 'gardevoir',
    when: { kind: 'Special', item: 'Dawn Stone' },
    replace: [{ from: 'kirlia', to: 'gardevoir', kind: 'Level', speed: 'Medium' }],
    why: 'Kirlia → Gardevoir is a Medium Level evolution; only Gallade needs a Dawn Stone (Colton, 2026-12-14).',
  },
];

/** Applies the fixes to the merged edges. A fix whose Pokémon isn't in the dataset is skipped. */
export function applyEvolutionFixes(
  edges: EvolutionEdge[],
  ids: ReadonlySet<string>,
  fixes: readonly EvolutionFix[],
): { edges: EvolutionEdge[]; stale: EvolutionFix[] } {
  let out = edges;
  const stale: EvolutionFix[] = [];
  for (const fix of fixes) {
    if (!ids.has(fix.from)) continue;
    const i = out.findIndex((e) => e.from === fix.from && e.to === fix.to);
    const matches =
      i >= 0 && Object.entries(fix.when).every(([k, v]) => out[i][k as keyof EvolutionEdge] === v);
    if (!matches) {
      stale.push(fix);
      continue;
    }
    out = [...out.slice(0, i), ...fix.replace, ...out.slice(i + 1)];
  }
  return { edges: out, stale };
}
