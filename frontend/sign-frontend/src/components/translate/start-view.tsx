import { ArrowUpRight } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Control, Layout, Space } from '@/constants/theme';
import { useKeyboardVisible } from '@/hooks/use-keyboard-visible';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

const EXAMPLES = ['Wo ist der Bahnhof?', 'Ich gehe morgen ins Kino.', 'Wie heißt du?'];

/** Empty state: one question, a few examples, nothing else. */
export function StartView({ onPick }: { onPick: (sentence: string) => void }) {
  const { colors } = useTheme();
  const keyboardVisible = useKeyboardVisible();
  const reduceMotion = useReducedMotion();

  // The content settles in once when the screen appears (after launch or "new translation").
  const [enter] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(enter, {
      toValue: 1,
      duration: 420,
      delay: 80,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [enter, reduceMotion]);

  return (
    <Animated.View
      style={[
        styles.root,
        { opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] },
      ]}
    >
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
    </Animated.View>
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
