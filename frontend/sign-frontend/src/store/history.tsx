import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { loadJson, saveJson } from '@/lib/storage';
import type { TranslationResult } from '@/types/translation';

export type HistoryEntry = { result: TranslationResult; favorite: boolean };

const KEY = 'history:v1';
const MAX_ENTRIES = 50;

type HistoryContextValue = {
  entries: HistoryEntry[];
  ready: boolean;
  add: (result: TranslationResult) => void;
  toggleFavorite: (id: string) => void;
  remove: (id: string) => void;
  clear: () => void;
};

const HistoryContext = createContext<HistoryContextValue | null>(null);

export function HistoryProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    loadJson<HistoryEntry[]>(KEY, []).then((stored) => {
      setEntries(Array.isArray(stored) ? stored : []);
      setReady(true);
    });
  }, []);

  const update = useCallback((fn: (prev: HistoryEntry[]) => HistoryEntry[]) => {
    setEntries((prev) => {
      const next = fn(prev);
      saveJson(KEY, next);
      return next;
    });
  }, []);

  const add = useCallback(
    (result: TranslationResult) =>
      update((prev) => {
        const same = (e: HistoryEntry) => e.result.original.trim().toLowerCase() === result.original.trim().toLowerCase();
        const previous = prev.find(same);
        const rest = prev.filter((e) => !same(e));
        return [{ result, favorite: previous?.favorite ?? false }, ...rest].slice(0, MAX_ENTRIES);
      }),
    [update],
  );

  const toggleFavorite = useCallback(
    (id: string) =>
      update((prev) => prev.map((e) => (e.result.id === id ? { ...e, favorite: !e.favorite } : e))),
    [update],
  );

  const remove = useCallback(
    (id: string) => update((prev) => prev.filter((e) => e.result.id !== id)),
    [update],
  );

  const clear = useCallback(() => update(() => []), [update]);

  const value = useMemo(
    () => ({ entries, ready, add, toggleFavorite, remove, clear }),
    [entries, ready, add, toggleFavorite, remove, clear],
  );
  return <HistoryContext.Provider value={value}>{children}</HistoryContext.Provider>;
}

export function useHistory() {
  const ctx = useContext(HistoryContext);
  if (!ctx) throw new Error('useHistory must be used inside HistoryProvider');
  return ctx;
}
