import { useEffect, useEffectEvent, useState } from 'react';
import { useVideoPlayer, type VideoPlayer } from 'expo-video';

import type { SignItem } from '@/types/translation';

/** How long a sign without video stays on screen at 1x. */
const TEXT_ONLY_MS = 1400;

function setPlaybackRate(player: VideoPlayer, rate: number) {
  player.playbackRate = rate;
}

/**
 * Plays a sequence of signs one after another.
 *
 * Signs with a video use a single shared player whose source is swapped per
 * sign. Signs without a video (fingerspelling, missing clips, load errors)
 * stay on screen for a moment and then advance on a timer.
 *
 * Remount the component that uses this hook (change its `key`) for a new
 * translation so all state starts fresh.
 */
export function useSignPlayer(signs: SignItem[], speed: number, loop: boolean) {
  const player = useVideoPlayer(null, (p) => {
    p.muted = true;
    p.loop = false;
  });

  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [finished, setFinished] = useState(false);
  /** Bumps whenever a sign starts, so even the same clip restarts. */
  const [run, setRun] = useState(0);
  const [failedRun, setFailedRun] = useState(-1);

  const current = signs[index];
  const url = current?.video?.url ?? null;
  const hasVideo = url !== null && failedRun !== run;

  const advance = useEffectEvent(() => {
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

  const markFailed = useEffectEvent(() => setFailedRun(run));

  // Load the clip of the current sign.
  useEffect(() => {
    if (url) {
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
      player.play();
      return;
    }
    const timer = setTimeout(() => advance(), TEXT_ONLY_MS / speed);
    return () => clearTimeout(timer);
  }, [player, playing, hasVideo, run, speed]);

  useEffect(() => {
    setPlaybackRate(player, speed);
  }, [player, speed]);

  useEffect(() => {
    const ended = player.addListener('playToEnd', () => advance());
    const status = player.addListener('statusChange', ({ status: s }) => {
      if (s === 'error') markFailed();
    });
    return () => {
      ended.remove();
      status.remove();
    };
  }, [player]);

  function start(at: number) {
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
