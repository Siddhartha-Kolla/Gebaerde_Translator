import { Pressable, StyleSheet, View } from 'react-native';

import { Control, Radius, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './app-text';

type Option<T> = { value: T; label: string };

type Props<T extends string | number> = {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Accessible name of the whole group. */
  label: string;
  /** sm: compact, content-sized (player). md: full width (settings, lists). */
  size?: 'sm' | 'md';
};

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  label,
  size = 'sm',
}: Props<T>) {
  const { colors } = useTheme();
  const compact = size === 'sm';

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[
        styles.group,
        { borderColor: colors.line, height: compact ? Control.compact : 40 },
        !compact && styles.fullWidth,
      ]}
    >
      {options.map((option, i) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            hitSlop={compact ? { top: 6, bottom: 6 } : undefined}
            style={[
              styles.item,
              compact ? { paddingHorizontal: Space.md } : styles.itemGrow,
              i > 0 && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.line },
              selected && { backgroundColor: colors.text },
            ]}
          >
            <AppText variant="smallStrong" tone={selected ? 'inverse' : 'muted'} style={styles.tabular}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
  fullWidth: { alignSelf: 'stretch' },
  item: { alignItems: 'center', justifyContent: 'center' },
  itemGrow: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
});
