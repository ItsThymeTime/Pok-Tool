import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  clearDataCache,
  loadMoves,
  loadNatures,
  loadPokemon,
  loadPokemonIndex,
} from '../data/client';
import { pickTarget } from '../game/generator';
import { generatePokemon, type StatMode } from '../game/generatorBuild';
import type { PokemonSheet } from '../game/pokemonSheet';
import type { Rank } from '../rules';
import { GmContext, matchSpecies, type GmState } from './GmContext';

const LOAD_FAILED =
  "Couldn't load the Pokédex data. Check your connection and press Generate again.";

const MODE_NAMES: Record<StatMode, string> = { random: 'Random', optimized: 'Optimized' };

/** Holds the GM generator's inputs and result above the routes, so they survive navigation. */
export function GmProvider({ children }: { children: ReactNode }) {
  const [speciesQuery, setSpeciesQuery] = useState('');
  const [rank, setRank] = useState<Rank | null>(null);
  const [mode, setMode] = useState<StatMode>('random');
  const [sheet, setSheet] = useState<PokemonSheet | null>(null);
  const [label, setLabel] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  // Only the latest Generate may set the result, if an earlier one finishes after it.
  const latest = useRef(0);

  const generate = useCallback(async () => {
    const run = ++latest.current;
    setGenerating(true);
    try {
      const index = await loadPokemonIndex();
      const chosen = matchSpecies(index, speciesQuery);
      if (chosen === undefined) return;
      const target = pickTarget(index, { speciesId: chosen?.id ?? null, rank }, Math.random);
      if (!target) {
        if (run === latest.current) setNotice(`No Pokémon can be generated at ${rank}.`);
        return;
      }
      const [species, moves, natures] = await Promise.all([
        loadPokemon(target.summary.file),
        loadMoves(),
        loadNatures(),
      ]);
      if (run !== latest.current) return;
      const generated = generatePokemon(
        { species, rank: target.rank, mode, moves, natures, uid: crypto.randomUUID() },
        Math.random,
      );
      setSheet(generated);
      setNotice(null);
      setLabel(
        [chosen?.name ?? 'Random Pokémon', rank ?? 'Random rank', MODE_NAMES[mode]].join(' · '),
      );
    } catch {
      // A failed fetch stays cached until cleared, so clear it: the next press loads again.
      clearDataCache();
      if (run === latest.current) setNotice(LOAD_FAILED);
    } finally {
      if (run === latest.current) setGenerating(false);
    }
  }, [speciesQuery, rank, mode]);

  const update = useCallback((change: (s: PokemonSheet) => PokemonSheet) => {
    setSheet((s) => (s ? change(s) : s));
  }, []);

  const value = useMemo<GmState>(
    () => ({
      speciesQuery,
      rank,
      mode,
      sheet,
      label,
      notice,
      generating,
      setSpeciesQuery,
      setRank,
      setMode,
      generate,
      update,
    }),
    [speciesQuery, rank, mode, sheet, label, notice, generating, generate, update],
  );
  return <GmContext value={value}>{children}</GmContext>;
}
