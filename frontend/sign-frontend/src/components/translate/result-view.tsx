import { FlipHorizontal2, Pause, Play, Repeat, Repeat1, RotateCcw } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ToggleChip } from '@/components/ui/toggle-chip';
import { Control, Space, Type } from '@/constants/theme';
import { useApiConfig } from '@/hooks/use-api-config';
import { useSignPlayer } from '@/hooks/use-sign-player';
import { useTheme } from '@/hooks/use-theme';
import { useSettings, type Speed } from '@/store/settings';
import type { TranslationResult } from '@/types/translation';

import { FeedbackForm } from './feedback-form';
import { VocabAdd } from './vocab-add';
import { SignStage } from './sign-stage';
import { UserBubble } from './user-bubble';

const SPEEDS = [
  { value: 0.25 as Speed, label: '0,25×' },
  { value: 0.5 as Speed, label: '0,5×' },
  { value: 0.75 as Speed, label: '0,75×' },
  { value: 1 as Speed, label: '1×' },
];

/** A finished translation with player. Give it a `key` per result. */
export function ResultView({ result }: { result: TranslationResult }) {
  const { colors } = useTheme();
  const { dgsUrl } = useApiConfig();
  const { settings, set } = useSettings();
  const [speed, setSpeed] = useState<Speed>(settings.speed);
  const [loop, setLoop] = useState(settings.loop);
  const [repeatSign, setRepeatSign] = useState(false);
  const { signs, sentences, notes } = result;

  const { players, active, index, current, playing, hasVideo, toggle, restart, jump } = useSignPlayer(signs, speed, loop, repeatSign);

  if (signs.length === 0) {
    return (
      <View style={styles.root}>
        <UserBubble text={result.original} />
        <AppText tone="muted">Zu diesem Text gibt es keine Gebärden.</AppText>
      </View>
    );
  }

  const video = current.video;
  const credit = video ? [video.author && `Video: ${video.author}`, video.license, 'SignDict'].filter(Boolean).join(' · ') : '';
  const missing = signs.filter((s) => !s.video && s.type !== 'fingeralphabet');
  const someVideos = signs.some((s) => s.video);
  const showMimik = sentences.some((s) => s.mimik);
  const words = groupWords(signs);
  const spelled = [...new Set(signs.flatMap((s) => (s.spelledWord ? [s.spelledWord] : [])))];

  return (
    <View style={styles.root}>
      <UserBubble text={result.original} />

      <View style={styles.block}>
        <SignStage players={players} active={active} signs={signs} index={index} playing={playing} hasVideo={hasVideo} onToggle={toggle} mirror={settings.mirror} />

        {/* Fixed height so the controls do not jump between signs. */}
        <View style={styles.credit}>
          {video && credit ? (
            <Text
              numberOfLines={1}
              accessibilityRole={video.sourceUrl ? 'link' : undefined}
              onPress={video.sourceUrl ? () => Linking.openURL(video.sourceUrl as string) : undefined}
              style={[Type.caption, { color: colors.muted }]}
            >
              {credit}
            </Text>
          ) : null}
        </View>

        <View style={styles.controls}>
          <IconButton icon={RotateCcw} label="Von vorn" onPress={restart} />
          <IconButton
            icon={playing ? Pause : Play}
            label={playing ? 'Pausieren' : 'Abspielen'}
            variant="solid"
            onPress={toggle}
          />
          <IconButton icon={Repeat} label="Schleife" active={loop} onPress={() => setLoop((v) => !v)} />
          <View style={styles.speed}>
            <SegmentedControl options={SPEEDS} value={speed} onChange={setSpeed} label="Tempo" />
          </View>
        </View>

        {/* Practice aids: copy the signer in a mirror, or watch one sign again and again. */}
        <View style={styles.practice}>
          <ToggleChip icon={FlipHorizontal2} label="Spiegeln" active={settings.mirror} onPress={() => set('mirror', !settings.mirror)} />
          <ToggleChip icon={Repeat1} label="Gebärde wiederholen" active={repeatSign} onPress={() => setRepeatSign((v) => !v)} />
          <VocabAdd sign={current} />
        </View>
      </View>

      {settings.showGloss && (
        <Text style={styles.glossLine} accessibilityLabel={`Glossen: ${words.map((w) => w.label).join(' ')}`}>
          {words.map((word) => {
            const active = index >= word.start && index <= word.end;
            return (
              <Text key={word.key}>
                <Text
                  onPress={() => jump(word.start)}
                  style={[
                    Type.gloss,
                    styles.glossWord,
                    active ? { backgroundColor: colors.marker, color: colors.markerText } : { color: colors.text },
                  ]}
                >
                  {` ${word.label} `}
                </Text>
                <Text style={Type.gloss}> </Text>
              </Text>
            );
          })}
        </Text>
      )}

      {showMimik && (
        <AppText variant="small" tone="muted">
          Mimik: {sentences[current.sentenceIndex]?.mimik ?? 'keine Angabe'}
        </AppText>
      )}

      {someVideos && missing.length > 0 && (
        <AppText variant="small" tone="muted">
          Kein Video gefunden für: {missing.map((s) => s.gloss).join(', ')}.
        </AppText>
      )}

      {spelled.length > 0 && (
        <AppText variant="small" tone="muted">
          Buchstabiert: {spelled.join(', ')}.
        </AppText>
      )}

      {dgsUrl !== null && <FeedbackForm result={result} />}

      {notes.map((note) => (
        <AppText key={note} variant="small" tone="muted">
          {note}
        </AppText>
      ))}
    </View>
  );
}

type Word = { key: string; label: string; start: number; end: number };

/** Letters that spell one word are shown as that word, highlighted while any of its letters plays. */
function groupWords(signs: TranslationResult['signs']): Word[] {
  const words: Word[] = [];
  signs.forEach((sign, i) => {
    const last = words[words.length - 1];
    if (sign.spelledWord && last && last.label === sign.spelledWord && sign.id.startsWith(`${last.key}.`)) {
      last.end = i;
    } else if (sign.spelledWord) {
      words.push({ key: sign.id.split('.')[0], label: sign.spelledWord, start: i, end: i });
    } else {
      words.push({ key: sign.id, label: sign.gloss, start: i, end: i });
    }
  });
  return words;
}

const styles = StyleSheet.create({
  root: { gap: Space.xl },
  block: { gap: Space.sm },
  credit: { minHeight: 16 },
  controls: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Space.xs, minHeight: Control.touch },
  speed: { marginLeft: 'auto' },
  practice: { flexDirection: 'row', flexWrap: 'wrap', gap: Space.sm, paddingTop: Space.xs },
  glossLine: { fontFamily: Type.gloss.fontFamily },
  glossWord: { borderRadius: 3, overflow: 'hidden' },
});
