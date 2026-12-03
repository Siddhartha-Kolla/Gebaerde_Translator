import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance } from 'react-native';

import { configureServers } from '@/api/translate';
import { loadJson, saveJson } from '@/lib/storage';

export type Speed = 0.25 | 0.5 | 0.75 | 1;
export type ThemePreference = 'system' | 'light' | 'dark';

export type Settings = {
  speed: Speed;
  /** Flip the videos, so learners can copy the signer as in a mirror. */
  mirror: boolean;
  /** Keep the videos of favourites on the device. */
  offlineFavorites: boolean;
  loop: boolean;
  showGloss: boolean;
  theme: ThemePreference;
  /** Server addresses and token typed under "Erweitert". Empty = use the value from the build. */
  dgsUrl: string;
  videoUrl: string;
  appToken: string;
};

const DEFAULTS: Settings = { offlineFavorites: true, mirror: false, speed: 1, loop: false, showGloss: true, theme: 'system', dgsUrl: '', videoUrl: '', appToken: '' };
const KEY = 'settings:v1';

type SettingsContextValue = {
  settings: Settings;
  ready: boolean;
  set: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    loadJson<Partial<Settings>>(KEY, {}).then((stored) => {
      const loaded = { ...DEFAULTS, ...stored };
      configureServers(loaded);
      setSettings(loaded);
      setReady(true);
    });
  }, []);

  // 'unspecified' hands control back to the system setting.
  useEffect(() => {
    // react-native-web has no setColorScheme, so skip it there.
    if (typeof Appearance.setColorScheme === 'function') {
      Appearance.setColorScheme(settings.theme === 'system' ? 'unspecified' : settings.theme);
    }
  }, [settings.theme]);

  const set = useCallback<SettingsContextValue['set']>((key, value) => {
    setSettings((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'dgsUrl' || key === 'videoUrl' || key === 'appToken') configureServers(next);
      saveJson(KEY, next);
      return next;
    });
  }, []);

  const value = useMemo(() => ({ settings, ready, set }), [settings, ready, set]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
