import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ClipPlayer } from '@/components/learn/clip-player';
import { LearnScreen } from '@/components/learn/learn-screen';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Control, Radius, Space } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { describeDue, dueSession, review, type Grade } from '@/lib/srs';
import { useVocabulary, type VocabEntry } from '@/store/vocabulary';

const GRADES: { grade: Grade; label: string }[] = [
  { grade: 'again', label: 'Nochmal' },
  { grade: 'good', label: 'Gut' },
  { grade: 'easy', label: 'Leicht' },
];

/** Practice session: watch the sign, think of the word, then check and rate yourself. */
export default function CardsScreen() {
  const vocabulary = useVocabulary();
  // The session is fixed when the screen opens, so cards do not jump around while you answer.
  const [queue, setQueue] = useState<string[]>(() => dueSession(vocabulary.entries, Date.now()).map((e) => e.id));
  const [position, setPosition] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(0);

  const entry = vocabulary.entries.find((e) => e.id === queue[position]);

  function answer(grade: Grade) {
    if (!entry) return;
    vocabulary.grade(entry.id, grade);
    // A missed card comes back at the end of this session.
    if (grade === 'again') setQueue((q) => [...q, entry.id]);
    setDone((n) => n + 1);
    setPosition((p) => p + 1);
    setRevealed(false);
  }

  return (
    <LearnScreen title="Karten üben">
      {entry ? (
        <Card
          key={`${entry.id}:${position}`}
          entry={entry}
          position={position}
          total={queue.length}
          revealed={revealed}
          onReveal={() => setRevealed(true)}
          onAnswer={answer}
        />
      ) : (
        <Finished done={done} />
      )}
    </LearnScreen>
  );
}

type CardProps = {
  entry: VocabEntry;
  position: number;
  total: number;
  revealed: boolean;
  onReveal: () => void;
  onAnswer: (grade: Grade) => void;
};

function Card({ entry, position, total, revealed, onReveal, onAnswer }: CardProps) {
  const { colors } = useTheme();
  const now = useNow();

  return (
    <View style={styles.card}>
      <AppText variant="small" tone="muted" accessibilityLiveRegion="polite">
        Karte {position + 1} von {total}
      </AppText>

      <ClipPlayer video={entry.video} hideLabel />

      {!revealed ? (
        <View style={styles.block}>
          <AppText tone="muted">Was bedeutet diese Gebärde?</AppText>
          <Button label="Antwort zeigen" onPress={onReveal} />
        </View>
      ) : (
        <View style={styles.block}>
          <AppText variant="display" accessibilityLiveRegion="polite">
            {entry.word}
          </AppText>
          <View style={styles.grades}>
            {GRADES.map(({ grade, label }) => (
              <Pressable
                key={grade}
                onPress={() => onAnswer(grade)}
                accessibilityRole="button"
                accessibilityLabel={`${label}, nächste Wiederholung: ${describeDue(review(entry.schedule, grade, now), now)}`}
                style={({ pressed }) => [
                  styles.grade,
                  { borderColor: colors.line, backgroundColor: grade === 'good' ? colors.text : 'transparent' },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <AppText variant="smallStrong" tone={grade === 'good' ? 'inverse' : 'text'}>
                  {label}
                </AppText>
                <AppText variant="caption" tone={grade === 'good' ? 'inverse' : 'muted'}>
                  {describeDue(review(entry.schedule, grade, now), now)}
                </AppText>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

function Finished({ done }: { done: number }) {
  const router = useRouter();
  const { entries } = useVocabulary();
  const now = useNow();
  const next = entries.length > 0 ? entries.reduce((a, b) => (a.schedule.due < b.schedule.due ? a : b)) : null;

  return (
    <View style={styles.block}>
      <AppText variant="title">{done === 0 ? 'Keine Karten fällig' : 'Fertig für heute'}</AppText>
      <AppText tone="muted">
        {done === 0
          ? 'Gerade gibt es nichts zu wiederholen.'
          : `Du hast ${done} ${done === 1 ? 'Karte' : 'Karten'} geübt.`}
        {next ? ` Die nächste Karte ist ${describeDue(next.schedule, now).toLowerCase()} dran.` : ''}
      </AppText>
      <Button label="Zurück" onPress={() => router.back()} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Space.lg },
  block: { gap: Space.md },
  grades: { flexDirection: 'row', gap: Space.sm },
  grade: {
    flex: 1,
    minHeight: Control.touch + Space.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingVertical: Space.sm,
  },
});
