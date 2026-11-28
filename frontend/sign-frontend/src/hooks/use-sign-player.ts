import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useVideoPlayer, type VideoPlayer } from 'expo-video';

import { localUriFor } from '@/lib/offline';
import { nextIndexOf, planSlots } from '@/lib/playlist';
import type { SignItem } from '@/types/translation';

/** How long a sign without video stays on screen at 1x. */
const TEXT_ONLY_MS = 1400;
/** A clip that has not become ready after this long is skipped. */
const LOAD_TIMEOUT_MS = 6000;

type Slot = 0 | 1;
/** Per slot: the load that finished ("<sign index>#<load number>"), or null. */
type Marks = [string | null, string | null];

function configure(player: VideoPlayer) {
  player.muted = true;
  player.loop = false;
  player.timeUpdateEventInterval = 0.05;
}

// Writing to a player is done in helpers so the hook body only reads.
function setPlaybackRate(player: VideoPlayer, rate: number) {
  player.playbackRate = rate;
}
function seekTo(player: VideoPlayer, seconds: number) {
  player.currentTime = seconds;
}

/**
 * Plays a sequence of signs one after another.
 *
 * Two players take turns. While one plays the current sign, the other one already loads the
 * next sign and waits at its start, so the change from one clip to the next has no loading
 * gap. Clips contain rest pose before and after the sign, so playback starts at the clip's
 * `trimStart` and moves on at `trimEnd`. Signs without a video (missing clips, load errors)
 * stay on screen for a moment and then advance on a timer.
 *
 * Remount the component that uses this hook (change its `key`) for a new translation so all
 * state starts fresh.
 */
export function useSignPlayer(signs: SignItem[], speed: number, loop: boolean, repeatSign = false) {
  const playerA = useVideoPlayer(null, configure);
  const playerB = useVideoPlayer(null, configure);
  const playerOf = (slot: Slot) => (slot === 0 ? playerA : playerB);

  const [index, setIndex] = useState(0);
  const [active, setActive] = useState<Slot>(0);
  const [playing, setPlaying] = useState(true);
  const [finished, setFinished] = useState(false);
  /** Bumps whenever the current sign (re)starts. */
  const [run, setRun] = useState(0);
  const [ready, setReady] = useState<Marks>([null, null]);
  const [failed, setFailed] = useState<[number | null, number | null]>([null, null]);

  // Bookkeeping that is not rendered: what each player was told to load.
  const assigned = useRef<[number | null, number | null]>([null, null]);
  const loadNumber = useRef<[number, number]>([0, 0]);
  const seeked = useRef<Marks>([null, null]);
  const advancedRun = useRef(-1);

  const current = signs[index];
  const hasVideo = current?.video !== undefined && failed[active] !== index;

  const hasClip = (i: number) => signs[i]?.video !== undefined;
  const markOf = (slot: Slot) => `${assigned.current[slot]}#${loadNumber.current[slot]}`;

  /** Hand the right signs to the two players. Only touches players that need a change. */
  function plan(activeSlot: Slot, at: number) {
    const wanted = planSlots(signs.length, at, activeSlot, loop, hasClip);
    ([0, 1] as const).forEach((slot) => {
      const want = wanted[slot];
      if (assigned.current[slot] === want) return;
      assigned.current[slot] = want;
      loadNumber.current[slot] += 1;
      seeked.current[slot] = null;
      const player = playerOf(slot);
      if (want === null) {
        player.pause();
      } else {
        const video = signs[want].video;
        if (video) player.replace({ uri: localUriFor(video.url) ?? video.url, useCaching: true });
      }
    });
  }

  /** Make `target` the current sign. Uses the preloaded player when it has that sign. */
  function goTo(target: number) {
    setFinished(false);
    setPlaying(true);
    setRun((r) => r + 1);

    if (target === index) {
      // Same sign again (restart, or a single looping sign): go back to its start.
      const start = signs[target]?.video?.trimStart ?? 0;
      if (signs[target]?.video) seekTo(playerOf(active), start);
      return;
    }

    const other: Slot = active === 0 ? 1 : 0;
    const preloaded = assigned.current[other] === target && ready[other] === markOf(other);
    setIndex(target);
    if (preloaded) {
      setActive(other);
      plan(other, target);
    } else {
      plan(active, target);
    }
  }

  const advance = useEffectEvent(() => {
    // The clip end can be reported twice (time update and end event).
    if (advancedRun.current === run) return;
    advancedRun.current = run;

    // Practice mode: stay on this sign and play it again.
    if (repeatSign) {
      goTo(index);
      return;
    }

    const next = nextIndexOf(signs.length, index, loop);
    if (next === null) {
      setPlaying(false);
      setFinished(true);
    } else {
      goTo(next);
    }
  });

  const onStatus = useEffectEvent((slot: Slot, status: string) => {
    const at = assigned.current[slot];
    if (status === 'error') {
      if (at !== null) setFailed((prev) => (slot === 0 ? [at, prev[1]] : [prev[0], at]));
    } else if (status === 'readyToPlay' && at !== null && seeked.current[slot] !== markOf(slot)) {
      seeked.current[slot] = markOf(slot);
      const start = signs[at]?.video?.trimStart ?? 0;
      if (start > 0) seekTo(playerOf(slot), start);
      const mark = markOf(slot);
      setReady((prev) => (slot === 0 ? [mark, prev[1]] : [prev[0], mark]));
    }
  });

  const onTime = useEffectEvent((slot: Slot, time: number) => {
    if (slot !== active || !playing) return;
    const end = current?.video?.trimEnd ?? null;
    if (end !== null && ready[slot] === markOf(slot) && assigned.current[slot] === index && time >= end) advance();
  });

  const onEnd = useEffectEvent((slot: Slot) => {
    if (slot === active) advance();
  });

  const planNow = useEffectEvent(() => plan(active, index));

  // First load, and again when looping is switched (the next sign of the last sign changes).
  useEffect(() => {
    planNow();
  }, [loop]);

  // Play the current clip, or time a sign that has no clip.
  useEffect(() => {
    const player = playerOf(active);
    const idle = playerOf(active === 0 ? 1 : 0);
    idle.pause();

    if (!playing) {
      player.pause();
      return;
    }
    if (hasVideo) {
      if (assigned.current[active] === index && ready[active] === markOf(active)) player.play();
      return;
    }
    const timer = setTimeout(() => advance(), TEXT_ONLY_MS / speed);
    return () => clearTimeout(timer);
    // playerOf and markOf only read refs and fixed players.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, hasVideo, active, index, run, ready, speed]);

  // Skip a clip that never finishes loading.
  useEffect(() => {
    if (!playing || !hasVideo) return;
    if (ready[active] === `${index}#${loadNumber.current[active]}`) return;
    const timer = setTimeout(() => setFailed((prev) => (active === 0 ? [index, prev[1]] : [prev[0], index])), LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [playing, hasVideo, active, index, run, ready]);

  useEffect(() => {
    setPlaybackRate(playerA, speed);
    setPlaybackRate(playerB, speed);
  }, [playerA, playerB, speed]);

  useEffect(() => {
    const subs = (
      [
        [0, playerA],
        [1, playerB],
      ] as const
    ).flatMap(([slot, player]) => [
      player.addListener('statusChange', ({ status }) => onStatus(slot, status)),
      player.addListener('timeUpdate', ({ currentTime }) => onTime(slot, currentTime)),
      player.addListener('playToEnd', () => onEnd(slot)),
    ]);
    return () => subs.forEach((sub) => sub.remove());
  }, [playerA, playerB]);

  return {
    players: [playerA, playerB] as const,
    active,
    index,
    current,
    playing,
    hasVideo,
    toggle() {
      if (playing) setPlaying(false);
      else if (finished) goTo(0);
      else setPlaying(true);
    },
    restart: () => goTo(0),
    jump: (to: number) => goTo(to),
  };
}
