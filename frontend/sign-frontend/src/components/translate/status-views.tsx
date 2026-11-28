import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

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
  error: { borderLeftWidth: 3, paddingLeft: Space.lg, gap: Space.sm, alignItems: 'flex-start' },
});
