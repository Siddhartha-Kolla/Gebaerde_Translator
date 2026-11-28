import type { VideoPlayer } from 'expo-video';

// Writing to a player happens in these helpers, so hooks and components only read from it.

/** Settings for every player: no sound, no built-in looping, frequent time updates for trimming. */
export function configurePlayer(player: VideoPlayer) {
  player.muted = true;
  player.loop = false;
  player.timeUpdateEventInterval = 0.05;
}

export function setPlaybackRate(player: VideoPlayer, rate: number) {
  player.playbackRate = rate;
}

export function seekTo(player: VideoPlayer, seconds: number) {
  player.currentTime = seconds;
}
