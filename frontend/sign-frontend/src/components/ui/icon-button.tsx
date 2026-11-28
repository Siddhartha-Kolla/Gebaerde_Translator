import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { Control, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  icon: LucideIcon;
  /** Spoken by screen readers. Required because there is no visible text. */
  label: string;
  onPress: () => void;
  /** plain: bare icon. solid: ink fill. toggled: filled when `active`. */
  variant?: 'plain' | 'solid';
  active?: boolean;
  disabled?: boolean;
  size?: number;
  style?: StyleProp<ViewStyle>;
};

export function IconButton({
  icon: Icon,
  label,
  onPress,
  variant = 'plain',
  active,
  disabled,
  size = Control.touch,
  style,
}: Props) {
  const { colors } = useTheme();
  const filled = variant === 'solid' || active === true;
  const color = filled ? colors.inverse : colors.text;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, selected: active }}
      hitSlop={size < Control.touch ? (Control.touch - size) / 2 : 0}
      style={({ pressed }) => [
        styles.base,
        { width: size, height: size },
        filled && { backgroundColor: colors.text },
        pressed && { opacity: 0.6 },
        disabled && { opacity: 0.35 },
        style,
      ]}
    >
      <Icon size={Control.icon} strokeWidth={Control.iconStroke} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
  },
});
