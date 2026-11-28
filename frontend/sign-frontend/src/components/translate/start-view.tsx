import { ArrowUpRight } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Control, Layout, Space } from '@/constants/theme';
import { useKeyboardVisible } from '@/hooks/use-keyboard-visible';
import { useTheme } from '@/hooks/use-theme';

const EXAMPLES = ['Wo ist der Bahnhof?', 'Ich gehe morgen ins Kino.', 'Wie heißt du?'];

/** Empty state: one question, a few examples, nothing else. */
export function StartView({ onPick }: { onPick: (sentence: string) => void }) {
  const { colors } = useTheme();
  const keyboardVisible = useKeyboardVisible();

  return (
    <View style={styles.root}>
      <View style={styles.center}>
        <AppText variant="display" style={styles.centerText}>
          Was soll ich übersetzen?
        </AppText>
        <AppText tone="muted" style={styles.centerText}>
          Schreibe einen deutschen Satz und sieh ihn in Deutscher Gebärdensprache.
        </AppText>
      </View>

      {!keyboardVisible && (
        <View style={styles.examples}>
          <AppText variant="caption" tone="muted" style={styles.examplesLabel}>
            Zum Ausprobieren
          </AppText>
          {EXAMPLES.map((sentence) => (
            <Pressable
              key={sentence}
              onPress={() => onPick(sentence)}
              accessibilityRole="button"
              accessibilityLabel={`Beispiel übersetzen: ${sentence}`}
              style={({ pressed }) => [
                styles.row,
                { borderTopColor: colors.line },
                pressed && { opacity: 0.6 },
              ]}
            >
              <AppText>{sentence}</AppText>
              <ArrowUpRight size={18} strokeWidth={Control.iconStroke} color={colors.muted} />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    maxWidth: Layout.maxWidth,
    alignSelf: 'center',
    paddingHorizontal: Layout.gutter,
  },
  center: { flex: 1, justifyContent: 'center', gap: Space.md, paddingHorizontal: Space.lg },
  centerText: { textAlign: 'center' },
  examples: { paddingBottom: Space.sm },
  examplesLabel: { marginBottom: Space.xs },
  row: {
    minHeight: Control.touch + 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
