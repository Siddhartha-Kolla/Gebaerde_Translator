import { useEffect, useEffectEvent, useState } from 'react';
import { useVideoPlayer } from 'expo-video';

import { localUriFor } from '@/lib/offline';
import { configurePlayer, seekTo, setPlaybackRate } from '@/lib/video-control';
import type { SignVideo } from '@/types/translation';

/**
 * Plays one clip in a loop, only the part in which the sign happens (`trimStart` to `trimEnd`).
 * Used for dictionary entries, letters and cards, where a single sign is watched again and again.
 */
export function useClipPlayer(video: SignVideo, speed: number, playing: boolean) {
  const player = useVideoPlayer(null, configurePlayer);
  const [readyUrl, setReadyUrl] = useState<string | null>(null);
  const start = video.trimStart ?? 0;
  const end = video.trimEnd;

  // Load the clip. The device copy is used when there is one.
  useEffect(() => {
    player.replace({ uri: localUriFor(video.url) ?? video.url, useCaching: true });
  }, [player, video.url]);

  const onStatus = useEffectEvent((status: string) => {
    if (status === 'readyToPlay' && readyUrl !== video.url) {
      if (start > 0) seekTo(player, start);
      setReadyUrl(video.url);
    }
  });

  // Back to the start of the sign when it ends, so it repeats without the rest pose.
  const onTime = useEffectEvent((time: number) => {
    if (end !== null && time >= end) seekTo(player, start);
  });
  const onEnd = useEffectEvent(() => {
    seekTo(player, start);
    if (playing) player.play();
  });

  useEffect(() => {
    const subs = [
      player.addListener('statusChange', ({ status }) => onStatus(status)),
      player.addListener('timeUpdate', ({ currentTime }) => onTime(currentTime)),
      player.addListener('playToEnd', () => onEnd()),
    ];
    return () => subs.forEach((sub) => sub.remove());
  }, [player]);

  useEffect(() => {
    if (playing && readyUrl === video.url) player.play();
    else player.pause();
  }, [player, playing, readyUrl, video.url]);

  useEffect(() => {
    setPlaybackRate(player, speed);
  }, [player, speed]);

  return player;
}
