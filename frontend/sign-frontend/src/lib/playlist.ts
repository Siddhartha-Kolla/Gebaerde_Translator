/**
 * Which sign comes after `index`. Null at the end of a non-looping sequence.
 * With `loop` the sequence wraps around to the first sign.
 */
export function nextIndexOf(count: number, index: number, loop: boolean): number | null {
  if (count === 0) return null;
  if (index + 1 < count) return index + 1;
  return loop ? 0 : null;
}

/**
 * What the two players should hold. The active player holds the current sign. The other one
 * preloads the next sign so that the switch between two clips has no loading gap.
 *
 * `hasVideo(i)` tells whether sign i has a clip. A sign without a clip needs no player.
 * Returns the sign index for slot 0 and slot 1, or null for "nothing to load".
 */
export function planSlots(
  count: number,
  index: number,
  active: 0 | 1,
  loop: boolean,
  hasVideo: (i: number) => boolean,
): [number | null, number | null] {
  const current = index < count && hasVideo(index) ? index : null;
  const next = nextIndexOf(count, index, loop);
  // The next sign is only preloaded when it is a different clip than the current one.
  const preload = next !== null && next !== index && hasVideo(next) ? next : null;

  return active === 0 ? [current, preload] : [preload, current];
}
