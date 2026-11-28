import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Layout, Space } from '@/constants/theme';

import { AppText } from './app-text';

type Props = {
  title: string;
  /** Replaces the title text, for example with the logo. The title is still used by screen readers. */
  titleSlot?: ReactNode;
  left?: ReactNode;
  right?: ReactNode;
};

/**
 * Three-slot header. The side slots have equal width, so the title stays
 * centred whatever the number of icons.
 */
export function ScreenHeader({ title, titleSlot, left, right }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top }}>
      <View style={styles.row}>
        <View style={[styles.side, styles.start]}>{left}</View>
        {titleSlot ?? (
          <AppText variant="bodyStrong" accessibilityRole="header" numberOfLines={1}>
            {title}
          </AppText>
        )}
        <View style={[styles.side, styles.end]}>{right}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    height: 52,
    width: '100%',
    maxWidth: Layout.maxWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Layout.gutter - Space.sm,
  },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  start: { justifyContent: 'flex-start' },
  end: { justifyContent: 'flex-end' },
});
