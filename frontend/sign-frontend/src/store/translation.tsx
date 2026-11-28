import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';

import { translateText, type TranslateStep } from '@/api/translate';
import type { TranslationResult } from '@/types/translation';

import { useHistory } from './history';

export type TranslationState =
  | { status: 'idle' }
  | { status: 'loading'; text: string; step: TranslateStep }
  | { status: 'success'; result: TranslationResult }
  | { status: 'error'; text: string; message: string };

type TranslationContextValue = {
  state: TranslationState;
  translate: (text: string) => void;
  /** Show an already translated result, for example from the history. */
  open: (result: TranslationResult) => void;
  reset: () => void;
};

const TranslationContext = createContext<TranslationContextValue | null>(null);

export function TranslationProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<TranslationState>({ status: 'idle' });
  const { add } = useHistory();
  const abortRef = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const translate = useCallback(
    (raw: string) => {
      const text = raw.trim();
      if (!text) return;

      cancel();
      const controller = new AbortController();
      abortRef.current = controller;
      setState({ status: 'loading', text, step: 'dgs' });

      translateText(text, {
        signal: controller.signal,
        onStep: (step) => {
          if (!controller.signal.aborted) setState({ status: 'loading', text, step });
        },
      })
        .then((result) => {
          if (controller.signal.aborted) return;
          add(result);
          setState({ status: 'success', result });
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          setState({
            status: 'error',
            text,
            message: error instanceof Error ? error.message : 'Unbekannter Fehler.',
          });
        });
    },
    [add, cancel],
  );

  const open = useCallback(
    (result: TranslationResult) => {
      cancel();
      setState({ status: 'success', result });
    },
    [cancel],
  );

  const reset = useCallback(() => {
    cancel();
    setState({ status: 'idle' });
  }, [cancel]);

  const value = useMemo(() => ({ state, translate, open, reset }), [state, translate, open, reset]);
  return <TranslationContext.Provider value={value}>{children}</TranslationContext.Provider>;
}

export function useTranslation() {
  const ctx = useContext(TranslationContext);
  if (!ctx) throw new Error('useTranslation must be used inside TranslationProvider');
  return ctx;
}
