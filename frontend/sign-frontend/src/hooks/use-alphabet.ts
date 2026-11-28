import { useEffect, useState } from 'react';

import { loadAlphabet, type SignSet } from '@/api/dictionary';

type State = { status: 'loading' | 'ready' | 'error'; set: SignSet; message: string };

/** Clips for the letters and digits, from the device when they are already stored. */
export function useAlphabet() {
  const [state, setState] = useState<State>({ status: 'loading', set: {}, message: '' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    loadAlphabet(controller.signal)
      .then((set) => {
        if (controller.signal.aborted) return;
        setState(
          Object.keys(set).length > 0
            ? { status: 'ready', set, message: '' }
            : { status: 'error', set: {}, message: 'Der Server hat keine Buchstaben geliefert.' },
        );
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          status: 'error',
          set: {},
          message: error instanceof Error ? error.message : 'Das Alphabet konnte nicht geladen werden.',
        });
      });
    return () => controller.abort();
  }, [attempt]);

  return {
    ...state,
    reload: () => {
      setState({ status: 'loading', set: {}, message: '' });
      setAttempt((a) => a + 1);
    },
  };
}
