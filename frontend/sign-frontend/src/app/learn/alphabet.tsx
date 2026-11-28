import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { DIGITS, LETTERS } from '@/api/dictionary';
import { ClipPlayer } from '@/components/learn/clip-player';
import { LearnScreen } from '@/components/learn/learn-screen';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Font, Radius, Space } from '@/constants/theme';
import { useAlphabet } from '@/hooks/use-alphabet';
import { useTheme } from '@/hooks/use-theme';

type Mode = 'letters' | 'digits';
const MODES = [
  { value: 'letters' as Mode, label: 'Buchstaben' },
  { value: 'digits' as Mode, label: 'Zahlen' },
];

export default function AlphabetScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const alphabet = useAlphabet();
  const [mode, setMode] = useState<Mode>('letters');
  const [selected, setSelected] = useState('A');

  const symbols = mode === 'letters' ? LETTERS : DIGITS;
  const symbol = symbols.includes(selected) ? selected : symbols[0];
  const video = alphabet.set[symbol];

  return (
    <LearnScreen title="Fingeralphabet">
      <SegmentedControl options={MODES} value={mode} onChange={setMode} label="Anzeige" size="md" />

      {alphabet.status === 'loading' && (
        <View style={styles.status} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.muted} />
          <AppText tone="muted">Lade Alphabet …</AppText>
        </View>
      )}

      {alphabet.status === 'error' && (
        <View style={[styles.error, { borderLeftColor: colors.danger }]} accessibilityRole="alert">
          <AppText variant="bodyStrong">Das hat nicht geklappt.</AppText>
          <AppText tone="muted">{alphabet.message}</AppText>
          <Button label="Erneut versuchen" onPress={alphabet.reload} />
        </View>
      )}

      {alphabet.status === 'ready' && (
        <>
          {video ? (
            <ClipPlayer key={video.url} video={video} label={symbol} />
          ) : (
            <AppText tone="muted">Für „{symbol}“ gibt es kein Video.</AppText>
          )}

          <View style={styles.grid} accessibilityRole="radiogroup">
            {symbols.map((s) => {
              const active = s === symbol;
              return (
                <Pressable
                  key={s}
                  onPress={() => setSelected(s)}
                  accessibilityRole="radio"
                  accessibilityLabel={s}
                  accessibilityState={{ checked: active }}
                  style={({ pressed }) => [
                    styles.cell,
                    { borderColor: active ? colors.text : colors.line },
                    active && { backgroundColor: colors.text },
                    !alphabet.set[s] && { opacity: 0.35 },
                    pressed && { opacity: 0.6 },
                  ]}
                >
                  <AppText style={[styles.symbol, { color: active ? colors.inverse : colors.text }]}>{s}</AppText>
                </Pressable>
              );
            })}
          </View>

          <Button label="Buchstabieren üben" variant="outline" onPress={() => router.push('/learn/spelling')} />
        </>
      )}
    </LearnScreen>
  );
}

const styles = StyleSheet.create({
  status: { flexDirection: 'row', alignItems: 'center', gap: Space.md },
  error: { borderLeftWidth: 3, paddingLeft: Space.lg, gap: Space.sm, alignItems: 'flex-start' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Space.sm },
  cell: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: Radius.md,
  },
  symbol: { fontFamily: Font.monoMedium, fontSize: 18, lineHeight: 24 },
});
