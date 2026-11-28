import { X } from 'lucide-react-native';
import { Linking, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Layout, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { VoiceNotice as Notice } from '@/hooks/use-voice-input';

/** Message about a failed or blocked voice input, shown above the input bar. */
export function VoiceNotice({ notice, onDismiss }: { notice: Notice; onDismiss: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.outer}>
      <View style={[styles.box, { borderLeftColor: colors.danger }]} accessibilityRole="alert">
        <View style={styles.text}>
          <AppText variant="small">{notice.message}</AppText>
          {notice.kind === 'denied' && (
            <Button label="Einstellungen öffnen" variant="outline" onPress={() => Linking.openSettings()} />
          )}
        </View>
        <IconButton icon={X} label="Hinweis schließen" size={36} onPress={onDismiss} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { width: '100%', maxWidth: Layout.maxWidth, alignSelf: 'center', paddingHorizontal: Layout.gutter },
  box: { flexDirection: 'row', alignItems: 'flex-start', gap: Space.sm, borderLeftWidth: 3, paddingLeft: Space.md },
  text: { flex: 1, gap: Space.sm, alignItems: 'flex-start', paddingVertical: Space.xs },
});
