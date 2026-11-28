import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';

import { Control, Radius, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './app-text';

type Props = {
  icon: LucideIcon;
  label: string;
  active: boolean;
  onPress: () => void;
};

/** A small on/off button with icon and text, for practice options. */
export function ToggleChip({ icon: Icon, label, active, onPress }: Props) {
  const { colors } = useTheme();
  const color = active ? colors.inverse : colors.text;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [
        styles.base,
        { borderColor: active ? colors.text : colors.line },
        active && { backgroundColor: colors.text },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Icon size={18} strokeWidth={Control.iconStroke} color={color} />
      <AppText variant="smallStrong" style={{ color }}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: Control.compact + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    paddingHorizontal: Space.md,
    borderWidth: 1,
    borderRadius: Radius.md,
  },
});
