import { useEffect, useState } from 'react';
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

/** After this long the user gets a hint that the server is slow, not stuck. */
const SLOW_AFTER_MS = 8000;

export function LoadingStatus({ step }: { step: TranslateStep }) {
  const { colors } = useTheme();
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={styles.column} accessibilityLiveRegion="polite" accessibilityRole="progressbar">
      <View style={styles.row}>
        <ActivityIndicator color={colors.muted} />
        <AppText tone="muted">{STEP_TEXT[step]}</AppText>
      </View>
      {slow && (
        <AppText variant="small" tone="muted">
          Das dauert länger als sonst. Die Übersetzung kann bis zu einer Minute brauchen.
        </AppText>
      )}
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
  column: { gap: Space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Space.md },
  error: { borderLeftWidth: 3, paddingLeft: Space.lg, gap: Space.sm, alignItems: 'flex-start' },
});
