import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from 'expo-audio';
import { useEffect, useRef, useState } from 'react';

import { transcribeAudio } from '@/api/translate';

/** Speech only needs mono and a low sample rate. Keeps the upload small. */
const OPTIONS: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 48000,
  isMeteringEnabled: true,
};

const MAX_MS = 120_000;
const MIN_MS = 600;

export type VoiceStatus = 'idle' | 'recording' | 'transcribing';
export type VoiceNotice = { kind: 'denied' | 'error'; message: string };

/**
 * Record speech, let the backend turn it into text, and hand the text to
 * `onText`. Nothing is translated here, so the user can fix the text first.
 */
export function useVoiceInput(onText: (text: string) => void) {
  const recorder = useAudioRecorder(OPTIONS);
  const recorderState = useAudioRecorderState(recorder, 100);
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [notice, setNotice] = useState<VoiceNotice | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const maxTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Latest callbacks for use inside async code and timers.
  const onTextRef = useRef(onText);
  const finishRef = useRef<() => void>(() => {});
  useEffect(() => {
    onTextRef.current = onText;
    finishRef.current = finish;
  });

  useEffect(
    () => () => {
      abortRef.current?.abort();
      if (maxTimerRef.current) clearTimeout(maxTimerRef.current);
    },
    [],
  );

  function clearMaxTimer() {
    if (maxTimerRef.current) clearTimeout(maxTimerRef.current);
    maxTimerRef.current = null;
  }

  async function start() {
    setNotice(null);
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setNotice({
          kind: 'denied',
          message: 'Das Mikrofon ist nicht erlaubt. Erlaube den Zugriff in den Systemeinstellungen oder tippe den Satz.',
        });
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setStatus('recording');
      // Stop by itself after the maximum length.
      maxTimerRef.current = setTimeout(() => finishRef.current(), MAX_MS);
    } catch {
      setNotice({ kind: 'error', message: 'Die Aufnahme konnte nicht gestartet werden.' });
    }
  }

  async function finish() {
    if (status !== 'recording') return;
    clearMaxTimer();
    const duration = recorderState.durationMillis;
    setStatus('transcribing');

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      const uri = recorder.uri;
      if (!uri || duration < MIN_MS) {
        setNotice({ kind: 'error', message: 'Die Aufnahme war zu kurz. Halte das Mikrofon etwas länger offen.' });
        return;
      }
      const text = await transcribeAudio(uri, controller.signal);
      if (controller.signal.aborted) return;
      onTextRef.current(text);
    } catch (error) {
      if (controller.signal.aborted) return;
      setNotice({
        kind: 'error',
        message: error instanceof Error ? error.message : 'Die Sprache konnte nicht erkannt werden.',
      });
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setStatus('idle');
    }
  }

  async function cancel() {
    clearMaxTimer();
    abortRef.current?.abort();
    abortRef.current = null;
    if (status === 'recording') {
      try {
        await recorder.stop();
        await setAudioModeAsync({ allowsRecording: false });
      } catch {
        // already stopped
      }
    }
    setStatus('idle');
  }

  // Metering is in dB, roughly -60 (quiet) to 0 (loud).
  const level = Math.min(1, Math.max(0, ((recorderState.metering ?? -60) + 60) / 60));

  return {
    status,
    durationMs: recorderState.durationMillis,
    level,
    notice,
    start,
    finish,
    cancel,
    dismissNotice: () => setNotice(null),
  };
}
