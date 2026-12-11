import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import type { DiceRoll } from '../game/dice';
import { DiceContext, type DiceState, type HistoryEntry, type RollPreset } from './DiceContext';
import { DICE_HISTORY_LIMIT } from './limits';

/** Holds the dice drawer's state above the routes, so it survives navigation. */
export function DiceProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [preset, setPreset] = useState<RollPreset | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const nextId = useRef(1);
  const opener = useRef<HTMLElement | null>(null);

  const open = useCallback((next?: RollPreset) => {
    if (document.activeElement instanceof HTMLElement) opener.current = document.activeElement;
    // A new object each time, so the same preset twice still resets the roller.
    if (next) setPreset({ ...next });
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
    opener.current?.focus();
    opener.current = null;
  }, []);

  const record = useCallback((roll: DiceRoll, label: string) => {
    const entry = { id: nextId.current++, roll, label };
    setHistory((h) => [entry, ...h].slice(0, DICE_HISTORY_LIMIT));
  }, []);

  const clearHistory = useCallback(() => setHistory([]), []);

  const value = useMemo<DiceState>(
    () => ({
      isOpen,
      preset,
      open,
      close,
      toggle: () => (isOpen ? close() : open()),
      history,
      record,
      clearHistory,
    }),
    [isOpen, preset, open, close, history, record, clearHistory],
  );
  return <DiceContext value={value}>{children}</DiceContext>;
}
