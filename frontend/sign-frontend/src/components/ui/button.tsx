import { Pressable, StyleSheet } from 'react-native';

import { Control, Radius, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './app-text';

type Props = {
  label: string;
  onPress: () => void;
  /** solid: ink fill. outline: hairline border. danger: red outline. */
  variant?: 'solid' | 'outline' | 'danger';
};

export function Button({ label, onPress, variant = 'solid' }: Props) {
  const { colors } = useTheme();
  const solid = variant === 'solid';
  const borderColor = variant === 'danger' ? colors.danger : colors.line;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.base,
        solid ? { backgroundColor: colors.text } : { borderWidth: 1, borderColor },
        pressed && { opacity: 0.7 },
      ]}
    >
      <AppText variant="smallStrong" tone={solid ? 'inverse' : variant === 'danger' ? 'danger' : 'text'}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: Control.touch,
    paddingHorizontal: Space.lg,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
});
