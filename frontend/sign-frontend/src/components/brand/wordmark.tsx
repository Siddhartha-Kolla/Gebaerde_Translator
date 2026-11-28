import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

// 2150 x 502 pixels, the same file at twice the size of the original logo.
const ASPECT = 2150 / 502;
const light = require('@/assets/images/wordmark.png');
const dark = require('@/assets/images/wordmark-dark.png');

/** The SignBridge logo with its name, in the colours of the current theme. */
export function Wordmark({ height = 34 }: { height?: number }) {
  const { scheme } = useTheme();
  return (
    <Image
      source={scheme === 'dark' ? dark : light}
      contentFit="contain"
      accessibilityLabel="SignBridge"
      accessibilityRole="header"
      style={[styles.image, { height, width: height * ASPECT }]}
    />
  );
}

const styles = StyleSheet.create({ image: { alignSelf: 'center' } });
