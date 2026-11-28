import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { localUriFor, syncOfflineVideos, type OfflineStats } from '@/lib/offline';
import type { TranslationResult } from '@/types/translation';

import { useHistory } from './history';
import { useVocabulary } from './vocabulary';
import { useSettings } from './settings';

type OfflineContextValue = {
  stats: OfflineStats;
  /** True while clips are being downloaded or removed. */
  syncing: boolean;
  /** Every clip of this translation is on the device. False when it has no clips. */
  isAvailable: (result: TranslationResult) => boolean;
};

const OfflineContext = createContext<OfflineContextValue | null>(null);

export function videoUrlsOf(result: TranslationResult): string[] {
  return result.signs.flatMap((s) => (s.video ? [s.video.url] : []));
}

/**
 * Keeps the videos of favourite translations and of the vocabulary cards on the device. It compares what the favourites need
 * with what is stored and fixes the difference, so favouriting, unfavouriting, deleting and
 * switching the setting all lead to the right result.
 */
export function OfflineProvider({ children }: { children: ReactNode }) {
  const history = useHistory();
  const vocabulary = useVocabulary();
  const { settings, ready: settingsReady } = useSettings();
  const [stats, setStats] = useState<OfflineStats>({ count: 0, bytes: 0, failed: 0 });
  const [syncing, setSyncing] = useState(false);
  const [version, setVersion] = useState(0);

  const latest = useRef<string[] | null>(null);
  const running = useRef(false);

  const desired = useMemo(() => {
    if (!settings.offlineFavorites) return [];
    const favourites = history.entries.filter((e) => e.favorite).flatMap((e) => videoUrlsOf(e.result));
    const learning = vocabulary.entries.map((e) => e.video.url);
    return [...new Set([...favourites, ...learning])].sort();
  }, [history.entries, vocabulary.entries, settings.offlineFavorites]);
  const desiredKey = desired.join('\n');

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setSyncing(true);
    try {
      while (latest.current) {
        const urls = latest.current;
        latest.current = null;
        setStats(await syncOfflineVideos(urls));
        setVersion((v) => v + 1);
      }
    } finally {
      running.current = false;
      setSyncing(false);
    }
  }, []);

  // Wait until history and settings are loaded. An empty list during start-up must not delete anything.
  const loaded = history.ready && vocabulary.ready && settingsReady;
  useEffect(() => {
    if (!loaded) return;
    latest.current = desiredKey ? desiredKey.split('\n') : [];
    void run();
  }, [loaded, desiredKey, run]);

  // Try again for clips that failed while there was no connection.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && loaded) {
        latest.current = desiredKey ? desiredKey.split('\n') : [];
        void run();
      }
    });
    return () => sub.remove();
  }, [loaded, desiredKey, run]);

  const isAvailable = useCallback(
    (result: TranslationResult) => {
      void version; // re-evaluated after every sync
      const urls = videoUrlsOf(result);
      return urls.length > 0 && urls.every((url) => localUriFor(url) !== null);
    },
    [version],
  );

  const value = useMemo(() => ({ stats, syncing, isAvailable }), [stats, syncing, isAvailable]);
  return <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>;
}

export function useOffline() {
  const ctx = useContext(OfflineContext);
  if (!ctx) throw new Error('useOffline must be used inside OfflineProvider');
  return ctx;
}
