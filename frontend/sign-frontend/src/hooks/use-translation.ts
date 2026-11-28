import { useCallback, useState } from 'react';

import { translate } from '@/api/translate';
import type { TranslationResult } from '@/types/translation';

export type TranslationState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; result: TranslationResult }
  | { status: 'error'; message: string };

export function useTranslation() {
  const [state, setState] = useState<TranslationState>({ status: 'idle' });

  const run = useCallback(async (sentence: string) => {
    const text = sentence.trim();
    if (!text) return;

    setState({ status: 'loading' });
    try {
      setState({ status: 'success', result: await translate(text) });
    } catch (error) {
      setState({
        status: 'error',
        message: error instanceof Error ? error.message : 'Unbekannter Fehler',
      });
    }
  }, []);

  return { state, translate: run };
}
