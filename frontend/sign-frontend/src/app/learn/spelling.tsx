import { Pause, Play, RotateCcw } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';

import { LearnScreen } from '@/components/learn/learn-screen';
import { SignStage } from '@/components/translate/sign-stage';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Font, Radius, Space } from '@/constants/theme';
import { useAlphabet } from '@/hooks/use-alphabet';
import { useSignPlayer } from '@/hooks/use-sign-player';
import { useTheme } from '@/hooks/use-theme';
import { isCorrectAnswer, pickWord } from '@/lib/spelling-words';
import { useSettings, type Speed } from '@/store/settings';
import type { SignItem } from '@/types/translation';
import type { SignSet } from '@/api/dictionary';

const SPEEDS = [
  { value: 0.5 as Speed, label: '0,5×' },
  { value: 0.75 as Speed, label: '0,75×' },
  { value: 1 as Speed, label: '1×' },
];

export default function SpellingScreen() {
  const { colors } = useTheme();
  const alphabet = useAlphabet();

  return (
    <LearnScreen title="Buchstabieren üben">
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

      {alphabet.status === 'ready' && <Game set={alphabet.set} />}
    </LearnScreen>
  );
}

/** The exercise: one word after the other, with a score. */
function Game({ set }: { set: SignSet }) {
  const available = (letter: string) => letter in set;
  const [word, setWord] = useState(() => pickWord(available));
  const [round, setRound] = useState(0);
  const [score, setScore] = useState({ correct: 0, total: 0 });

  return (
    <>
      <AppText tone="muted">
        Ein Wort wird buchstabiert. Schau zu und schreibe das Wort auf. Du kannst es so oft ansehen, wie du möchtest.
      </AppText>
      <Round
        key={round}
        word={word}
        set={set}
        onChecked={(correct) => setScore((s) => ({ correct: s.correct + (correct ? 1 : 0), total: s.total + 1 }))}
        onNext={() => {
          setWord(pickWord(available, word));
          setRound((r) => r + 1);
        }}
      />
      {score.total > 0 && (
        <AppText variant="small" tone="muted">
          {score.correct} von {score.total} richtig
        </AppText>
      )}
    </>
  );
}

type RoundProps = { word: string; set: SignSet; onChecked: (correct: boolean) => void; onNext: () => void };

/** One word: watch the letters, type the word, check. Remounted for every word. */
function Round({ word, set, onChecked, onNext }: RoundProps) {
  const { colors } = useTheme();
  const { settings } = useSettings();
  const [speed, setSpeed] = useState<Speed>(settings.speed >= 0.5 ? settings.speed : 0.5);
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState<'open' | 'correct' | 'wrong'>('open');

  const signs = useMemo<SignItem[]>(
    () =>
      [...word].map((letter, i) => ({
        id: `${i}`,
        gloss: letter,
        type: 'fingeralphabet',
        sentenceIndex: 0,
        video: set[letter],
      })),
    [word, set],
  );

  const { players, active, index, playing, hasVideo, toggle, restart } = useSignPlayer(signs, speed, false);

  function check() {
    if (result !== 'open' || !answer.trim()) return;
    const correct = isCorrectAnswer(answer, word);
    setResult(correct ? 'correct' : 'wrong');
    onChecked(correct);
  }

  return (
    <View style={styles.round}>
      <SignStage
        players={players}
        active={active}
        signs={signs}
        index={index}
        playing={playing}
        hasVideo={hasVideo}
        onToggle={toggle}
        mirror={settings.mirror}
        hideLabel={result === 'open'}
      />

      <View style={styles.controls}>
        <IconButton icon={RotateCcw} label="Von vorn" onPress={restart} />
        <IconButton
          icon={playing ? Pause : Play}
          label={playing ? 'Pausieren' : 'Abspielen'}
          variant="solid"
          onPress={toggle}
        />
        <View style={styles.speed}>
          <SegmentedControl options={SPEEDS} value={speed} onChange={setSpeed} label="Tempo" />
        </View>
      </View>

      <TextInput
        value={answer}
        onChangeText={setAnswer}
        placeholder="Welches Wort ist das?"
        placeholderTextColor={colors.muted}
        accessibilityLabel="Antwort"
        autoCapitalize="characters"
        autoCorrect={false}
        editable={result === 'open'}
        returnKeyType="done"
        onSubmitEditing={check}
        selectionColor={colors.text}
        style={[styles.input, { color: colors.text, borderColor: colors.line, backgroundColor: colors.surface }]}
      />

      {result === 'open' ? (
        <View style={styles.row}>
          <Button label="Prüfen" onPress={check} />
          <Button label="Lösung zeigen" variant="outline" onPress={() => { setResult('wrong'); onChecked(false); }} />
        </View>
      ) : (
        <View style={styles.feedback} accessibilityLiveRegion="polite">
          <AppText variant="bodyStrong">{result === 'correct' ? 'Richtig.' : `Das Wort war: ${word}`}</AppText>
          <Button label="Nächstes Wort" onPress={onNext} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  status: { flexDirection: 'row', alignItems: 'center', gap: Space.md },
  error: { borderLeftWidth: 3, paddingLeft: Space.lg, gap: Space.sm, alignItems: 'flex-start' },
  round: { gap: Space.md },
  controls: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Space.xs },
  speed: { marginLeft: 'auto' },
  input: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Space.md,
    paddingVertical: Space.md,
    fontFamily: Font.monoMedium,
    fontSize: 18,
    letterSpacing: 1,
  },
  row: { flexDirection: 'row', gap: Space.sm, flexWrap: 'wrap' },
  feedback: { gap: Space.md },
});
