import { ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Control, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  title: string;
  hint?: string;
  onPress: () => void;
};

/** A tappable row of the learning menu: title, one line of explanation and a chevron. */
export function LearnRow({ title, hint, onPress }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={hint ? `${title}. ${hint}` : title}
      style={({ pressed }) => [styles.row, { borderTopColor: colors.line }, pressed && { opacity: 0.6 }]}
    >
      <View style={styles.text}>
        <AppText variant="bodyStrong">{title}</AppText>
        {hint && (
          <AppText variant="small" tone="muted">
            {hint}
          </AppText>
        )}
      </View>
      <ChevronRight size={20} strokeWidth={Control.iconStroke} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: Control.touch + Space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.md,
    paddingVertical: Space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  text: { flex: 1, gap: 2 },
});
