import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Space } from '@/constants/theme';

/**
 * Space to leave below content at the bottom of a screen.
 *
 * `insets.bottom` is the system area: the home indicator on iPhones, the gesture bar or the three
 * buttons on Android. Its height differs a lot between phones (0 to about 48). Adding a constant
 * gap on top of it, instead of taking the larger of the two, keeps the visible distance between our
 * content and the system area the same on every phone.
 */
export function useBottomSpacing(gap: number = Space.sm, minimum: number = Space.md): number {
  const { bottom } = useSafeAreaInsets();
  return Math.max(bottom + gap, minimum);
}
