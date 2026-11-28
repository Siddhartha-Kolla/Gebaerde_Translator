import { useRouter } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ClipPlayer } from '@/components/learn/clip-player';
import { LearnScreen } from '@/components/learn/learn-screen';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Control, Space } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { describeDue, isDue } from '@/lib/srs';
import { useVocabulary } from '@/store/vocabulary';

export default function VocabularyScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { entries, remove } = useVocabulary();
  const [openId, setOpenId] = useState<string | null>(null);
  const now = useNow();
  const due = entries.filter((e) => isDue(e.schedule, now)).length;

  return (
    <LearnScreen title="Vokabeln">
      {entries.length === 0 ? (
        <View style={styles.block}>
          <AppText variant="bodyStrong">Noch keine Gebärden gespeichert</AppText>
          <AppText tone="muted">
            Suche im Wörterbuch ein Wort und tippe auf „Zu Vokabeln“. Oder tippe unter einer Übersetzung auf „lernen“,
            während die Gebärde läuft.
          </AppText>
          <Button label="Zum Wörterbuch" onPress={() => router.push('/learn/dictionary')} />
        </View>
      ) : (
        <>
          <View style={styles.block}>
            <AppText tone="muted">
              {due === 0
                ? 'Gerade ist keine Karte fällig.'
                : due === 1
                  ? 'Eine Karte ist fällig.'
                  : `${due} Karten sind fällig.`}
            </AppText>
            {due > 0 && <Button label={`Karten üben (${due})`} onPress={() => router.push('/learn/cards')} />}
          </View>

          <View>
            {entries.map((entry) => {
              const open = entry.id === openId;
              return (
                <View key={entry.id} style={[styles.item, { borderTopColor: colors.line }]}>
                  <View style={styles.row}>
                    <Pressable
                      onPress={() => setOpenId(open ? null : entry.id)}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: open }}
                      accessibilityLabel={`${entry.word}, ${describeDue(entry.schedule, now)}`}
                      style={({ pressed }) => [styles.main, pressed && { opacity: 0.6 }]}
                    >
                      <AppText numberOfLines={2}>{entry.word}</AppText>
                      <AppText variant="caption" tone="muted">
                        {describeDue(entry.schedule, now)}
                      </AppText>
                    </Pressable>
                    <IconButton icon={Trash2} label={`Entfernen: ${entry.word}`} onPress={() => remove(entry.id)} />
                  </View>
                  {open && <ClipPlayer key={entry.video.url} video={entry.video} label={entry.word} />}
                </View>
              );
            })}
          </View>
        </>
      )}
    </LearnScreen>
  );
}

const styles = StyleSheet.create({
  block: { gap: Space.md },
  item: { borderTopWidth: StyleSheet.hairlineWidth, paddingBottom: Space.sm, gap: Space.sm },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: Control.touch + Space.sm },
  main: { flex: 1, gap: 2, paddingVertical: Space.sm, paddingRight: Space.sm },
});
