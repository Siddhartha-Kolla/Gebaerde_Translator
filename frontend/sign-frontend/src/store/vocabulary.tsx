import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { loadJson, saveJson } from '@/lib/storage';
import { newSchedule, review, type Grade, type Schedule } from '@/lib/srs';
import type { SignVideo } from '@/types/translation';

/** One sign the user wants to learn, with its practice schedule. */
export type VocabEntry = {
  /** The address of the clip. One entry per clip, so variants of a word can be saved separately. */
  id: string;
  /** What the sign means, shown on the back of the card. */
  word: string;
  video: SignVideo;
  addedAt: number;
  schedule: Schedule;
};

const KEY = 'vocabulary:v1';

type VocabularyContextValue = {
  entries: VocabEntry[];
  ready: boolean;
  has: (videoUrl: string) => boolean;
  add: (word: string, video: SignVideo) => void;
  remove: (id: string) => void;
  grade: (id: string, grade: Grade) => void;
};

const VocabularyContext = createContext<VocabularyContextValue | null>(null);

export function VocabularyProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<VocabEntry[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    loadJson<VocabEntry[]>(KEY, []).then((stored) => {
      setEntries(Array.isArray(stored) ? stored : []);
      setReady(true);
    });
  }, []);

  const update = useCallback((fn: (prev: VocabEntry[]) => VocabEntry[]) => {
    setEntries((prev) => {
      const next = fn(prev);
      saveJson(KEY, next);
      return next;
    });
  }, []);

  const has = useCallback((videoUrl: string) => entries.some((e) => e.id === videoUrl), [entries]);

  const add = useCallback(
    (word: string, video: SignVideo) =>
      update((prev) =>
        prev.some((e) => e.id === video.url)
          ? prev
          : [{ id: video.url, word, video, addedAt: Date.now(), schedule: newSchedule(Date.now()) }, ...prev],
      ),
    [update],
  );

  const remove = useCallback((id: string) => update((prev) => prev.filter((e) => e.id !== id)), [update]);

  const grade = useCallback(
    (id: string, result: Grade) =>
      update((prev) =>
        prev.map((e) => (e.id === id ? { ...e, schedule: review(e.schedule, result, Date.now()) } : e)),
      ),
    [update],
  );

  const value = useMemo(
    () => ({ entries, ready, has, add, remove, grade }),
    [entries, ready, has, add, remove, grade],
  );
  return <VocabularyContext.Provider value={value}>{children}</VocabularyContext.Provider>;
}

export function useVocabulary() {
  const ctx = useContext(VocabularyContext);
  if (!ctx) throw new Error('useVocabulary must be used inside VocabularyProvider');
  return ctx;
}
