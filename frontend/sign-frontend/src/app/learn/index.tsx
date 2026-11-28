import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { LearnRow } from '@/components/learn/learn-row';
import { LearnScreen } from '@/components/learn/learn-screen';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Space } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { isDue } from '@/lib/srs';
import { useVocabulary } from '@/store/vocabulary';

export default function LearnHub() {
  const router = useRouter();
  const { entries } = useVocabulary();
  const now = useNow();
  const due = entries.filter((e) => isDue(e.schedule, now)).length;

  return (
    <LearnScreen title="Lernen">
      {due > 0 && (
        <View style={{ gap: Space.sm }}>
          <AppText tone="muted">
            {due === 1 ? 'Eine Karte ist zum Wiederholen fällig.' : `${due} Karten sind zum Wiederholen fällig.`}
          </AppText>
          <Button label={`Karten üben (${due})`} onPress={() => router.push('/learn/cards')} />
        </View>
      )}

      <View>
        <LearnRow
          title="Wörterbuch"
          hint="Eine Gebärde nachschlagen, auch Varianten"
          onPress={() => router.push('/learn/dictionary')}
        />
        <LearnRow
          title="Fingeralphabet"
          hint="Buchstaben und Zahlen ansehen"
          onPress={() => router.push('/learn/alphabet')}
        />
        <LearnRow
          title="Buchstabieren üben"
          hint="Lies Wörter, die buchstabiert werden"
          onPress={() => router.push('/learn/spelling')}
        />
        <LearnRow
          title="Vokabeln"
          hint={
            entries.length === 0
              ? 'Noch keine Gebärden gespeichert'
              : `${entries.length} gespeichert, ${due} fällig`
          }
          onPress={() => router.push('/learn/vocabulary')}
        />
      </View>

      <AppText variant="small" tone="muted">
        Vokabeln sammelst du im Wörterbuch oder unter einer Übersetzung: Tippe dort auf „lernen“, während die
        Gebärde läuft. Die Videos von Vokabeln werden auf dem Gerät gespeichert und laufen auch ohne Internet.
      </AppText>
    </LearnScreen>
  );
}
