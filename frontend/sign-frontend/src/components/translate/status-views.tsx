import { ActivityIndicator, StyleSheet, View } from 'react-native';

import type { TranslateStep } from '@/api/translate';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const STEP_TEXT: Record<TranslateStep, string> = {
  dgs: 'Übersetze in DGS …',
  videos: 'Suche Gebärdenvideos …',
};

export function LoadingStatus({ step }: { step: TranslateStep }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row} accessibilityLiveRegion="polite" accessibilityRole="progressbar">
      <ActivityIndicator color={colors.muted} />
      <AppText tone="muted">{STEP_TEXT[step]}</AppText>
    </View>
  );
}

export function ErrorStatus({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.error, { borderLeftColor: colors.danger }]} accessibilityRole="alert">
      <AppText variant="bodyStrong">Das hat nicht geklappt.</AppText>
      <AppText tone="muted">{message}</AppText>
      <Button label="Erneut versuchen" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Space.md },
  error: { borderLeftWidth: 3, paddingLeft: Space.lg, gap: Space.sm, alignItems: 'flex-start' },
});
