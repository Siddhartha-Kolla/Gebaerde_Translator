import { useRouter } from 'expo-router';
import { Bookmark, GraduationCap, Settings, SquarePen } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Wordmark } from '@/components/brand/wordmark';
import { Composer } from '@/components/translate/composer';
import { LoadingView } from '@/components/translate/loading-view';
import { RecorderBar } from '@/components/translate/recorder-bar';
import { ResultView } from '@/components/translate/result-view';
import { StartView } from '@/components/translate/start-view';
import { ErrorStatus } from '@/components/translate/status-views';
import { UserBubble } from '@/components/translate/user-bubble';
import { VoiceNotice } from '@/components/translate/voice-notice';
import { IconButton } from '@/components/ui/icon-button';
import { ScreenHeader } from '@/components/ui/screen-header';
import { Layout, Space } from '@/constants/theme';
import { useApiConfig } from '@/hooks/use-api-config';
import { useTheme } from '@/hooks/use-theme';
import { useVoiceInput } from '@/hooks/use-voice-input';
import { useTranslation } from '@/store/translation';

export default function TranslateScreen() {
  const { colors } = useTheme();
  const { videoUrl } = useApiConfig();
  const router = useRouter();
  const { state, translate, reset } = useTranslation();
  const [text, setText] = useState('');
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const busy = state.status === 'loading';

  // Recognised speech goes into the input so it can be corrected before sending.
  const voice = useVoiceInput((spoken) => {
    setText((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
    inputRef.current?.focus();
  });

  function submit(sentence: string) {
    if (!sentence.trim() || busy) return;
    Keyboard.dismiss();
    setText('');
    translate(sentence);
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title="SignBridge"
        titleSlot={<Wordmark />}
        left={
          <>
            <IconButton icon={Bookmark} label="Gespeichert" onPress={() => router.push('/saved')} />
            <IconButton icon={GraduationCap} label="Lernen" onPress={() => router.push('/learn')} />
          </>
        }
        right={
          <>
            {state.status !== 'idle' && <IconButton icon={SquarePen} label="Neue Übersetzung" onPress={reset} />}
            <IconButton icon={Settings} label="Einstellungen" onPress={() => router.push('/settings')} />
          </>
        }
      />

      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        {state.status === 'idle' ? (
          <StartView onPick={submit} />
        ) : (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
          >
            {state.status === 'loading' && (
              <View style={styles.stack}>
                <UserBubble text={state.text} />
                <LoadingView text={state.text} step={state.step} withVideos={videoUrl !== null} />
              </View>
            )}
            {state.status === 'error' && (
              <View style={styles.stack}>
                <UserBubble text={state.text} />
                <ErrorStatus message={state.message} onRetry={() => translate(state.text)} />
              </View>
            )}
            {state.status === 'success' && <ResultView key={state.result.id} result={state.result} />}
          </ScrollView>
        )}

        {voice.notice && <VoiceNotice notice={voice.notice} onDismiss={voice.dismissNotice} />}

        {voice.status === 'idle' ? (
          <Composer
            value={text}
            onChangeText={setText}
            onSubmit={() => submit(text)}
            onMic={() => {
              Keyboard.dismiss();
              voice.start();
            }}
            inputRef={inputRef}
            busy={busy}
          />
        ) : (
          <RecorderBar
            status={voice.status}
            durationMs={voice.durationMs}
            level={voice.level}
            onStop={voice.finish}
            onCancel={voice.cancel}
          />
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: Layout.maxWidth,
    alignSelf: 'center',
    paddingHorizontal: Layout.gutter,
    paddingTop: Space.sm,
    paddingBottom: Space.xl,
  },
  stack: { gap: Space.xl },
});
