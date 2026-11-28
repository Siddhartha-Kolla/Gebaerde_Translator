import { Image } from 'expo-image';
import { View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

// 900 x 689 pixels. Hands and arc are two images of the same size, so they lie exactly on top of each other.
export const MARK_ASPECT = 900 / 689;
export const handsLight = require('@/assets/images/logo-hands.png');
export const handsDark = require('@/assets/images/logo-hands-dark.png');
export const arc = require('@/assets/images/logo-arc.png');

/** The hands and the amber arc, without the name. */
export function LogoMark({ width = 48 }: { width?: number }) {
  const { scheme } = useTheme();
  const size = { width, height: width / MARK_ASPECT };
  return (
    <View style={size} accessible accessibilityRole="image" accessibilityLabel="SignBridge">
      <Image source={scheme === 'dark' ? handsDark : handsLight} contentFit="contain" style={size} />
      <Image source={arc} contentFit="contain" style={[size, { position: 'absolute' }]} />
    </View>
  );
}
