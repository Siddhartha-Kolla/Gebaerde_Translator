import { useColorScheme } from 'react-native';

import { Colors, type ThemeColors } from '@/constants/theme';

/** Current palette. Follows the system unless the user picked a theme in the settings. */
export function useTheme(): { scheme: 'light' | 'dark'; colors: ThemeColors } {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { scheme, colors: Colors[scheme] };
}
