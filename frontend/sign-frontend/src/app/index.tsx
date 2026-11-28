import { useRouter } from 'expo-router';
import { Bookmark, Settings, SquarePen } from 'lucide-react-native';
import { useState } from 'react';
import { Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';

import { Composer } from '@/components/translate/composer';
import { ResultView } from '@/components/translate/result-view';
import { StartView } from '@/components/translate/start-view';
import { ErrorStatus, LoadingStatus } from '@/components/translate/status-views';
import { UserBubble } from '@/components/translate/user-bubble';
import { IconButton } from '@/components/ui/icon-button';
import { ScreenHeader } from '@/components/ui/screen-header';
import { Layout, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/store/translation';

export default function TranslateScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { state, translate, reset } = useTranslation();
  const [text, setText] = useState('');
  const busy = state.status === 'loading';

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
        left={<IconButton icon={Bookmark} label="Gespeichert" onPress={() => router.push('/saved')} />}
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
                <LoadingStatus step={state.step} />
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

        <Composer value={text} onChangeText={setText} onSubmit={() => submit(text)} busy={busy} />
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
