import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useVideoPlayer, type VideoPlayer } from 'expo-video';

import type { SignItem } from '@/types/translation';

/** How long a sign without video stays on screen at 1x. */
const TEXT_ONLY_MS = 1400;
/** A clip that has not become ready after this long is skipped. */
const LOAD_TIMEOUT_MS = 6000;

function setPlaybackRate(player: VideoPlayer, rate: number) {
  player.playbackRate = rate;
}

function seekTo(player: VideoPlayer, seconds: number) {
  player.currentTime = seconds;
}

/**
 * Plays a sequence of signs one after another.
 *
 * Signs with a video use a single shared player whose source is swapped per
 * sign. Clips contain rest pose before and after the sign, so playback starts
 * at the clip's `trimStart` and moves on at `trimEnd`. Signs without a video
 * (missing clips, load errors) stay on screen for a moment and then advance on
 * a timer.
 *
 * Remount the component that uses this hook (change its `key`) for a new
 * translation so all state starts fresh.
 */
export function useSignPlayer(signs: SignItem[], speed: number, loop: boolean) {
  const player = useVideoPlayer(null, (p) => {
    p.muted = true;
    p.loop = false;
    p.timeUpdateEventInterval = 0.05;
  });

  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [finished, setFinished] = useState(false);
  /** Bumps whenever a sign starts, so even the same clip restarts. */
  const [run, setRun] = useState(0);
  /** The run whose clip has loaded and been moved to its start. */
  const [readyRun, setReadyRun] = useState(-1);
  const [failedRun, setFailedRun] = useState(-1);
  const advancedRun = useRef(-1);
  /** The run whose source has been handed to the player. */
  const loadingRun = useRef(-1);

  const current = signs[index];
  const url = current?.video?.url ?? null;
  const trimStart = current?.video?.trimStart ?? 0;
  const trimEnd = current?.video?.trimEnd ?? null;
  const hasVideo = url !== null && failedRun !== run;
  const ready = readyRun === run;

  const advance = useEffectEvent(() => {
    // The clip end can be reported twice (time update and end event).
    if (advancedRun.current === run) return;
    advancedRun.current = run;

    if (index < signs.length - 1) {
      setIndex(index + 1);
      setRun((r) => r + 1);
    } else if (loop) {
      setIndex(0);
      setRun((r) => r + 1);
    } else {
      setPlaying(false);
      setFinished(true);
    }
  });

  const onStatus = useEffectEvent((status: string) => {
    if (status === 'error') {
      setFailedRun(run);
    } else if (status === 'readyToPlay' && url && readyRun !== run && loadingRun.current === run) {
      if (trimStart > 0) seekTo(player, trimStart);
      setReadyRun(run);
    }
  });

  const onTime = useEffectEvent((time: number) => {
    if (ready && playing && trimEnd !== null && time >= trimEnd) advance();
  });

  // Load the clip of the current sign.
  useEffect(() => {
    if (url) {
      loadingRun.current = run;
      player.replace({ uri: url, useCaching: true });
    } else {
      player.pause();
    }
  }, [player, url, run]);

  // Play, pause, or time a sign that has no video.
  useEffect(() => {
    if (!playing) {
      player.pause();
      return;
    }
    if (hasVideo) {
      if (ready) player.play();
      return;
    }
    const timer = setTimeout(() => advance(), TEXT_ONLY_MS / speed);
    return () => clearTimeout(timer);
  }, [player, playing, hasVideo, ready, run, speed]);

  // Skip a clip that never finishes loading.
  useEffect(() => {
    if (!playing || !hasVideo || ready) return;
    const timer = setTimeout(() => setFailedRun(run), LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [playing, hasVideo, ready, run]);

  useEffect(() => {
    setPlaybackRate(player, speed);
  }, [player, speed]);

  useEffect(() => {
    const subs = [
      player.addListener('playToEnd', () => advance()),
      player.addListener('statusChange', ({ status }) => onStatus(status)),
      player.addListener('timeUpdate', ({ currentTime }) => onTime(currentTime)),
    ];
    return () => subs.forEach((sub) => sub.remove());
  }, [player]);

  function start(at: number) {
    advancedRun.current = -1;
    setIndex(at);
    setRun((r) => r + 1);
    setFinished(false);
    setPlaying(true);
  }

  return {
    player,
    index,
    current,
    playing,
    hasVideo,
    toggle() {
      if (playing) setPlaying(false);
      else if (finished) start(0);
      else setPlaying(true);
    },
    restart: () => start(0),
    jump: (to: number) => start(to),
  };
}
