import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { sendFeedback } from '@/api/translate';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Font, Radius, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { TranslationResult } from '@/types/translation';

type Status = 'closed' | 'open' | 'sending' | 'sent';

/**
 * "Stimmt etwas nicht?" Opens a small form. The sentence, the glosses and what the
 * user writes go to the backend, where they are collected to improve the translation.
 */
export function FeedbackForm({ result }: { result: TranslationResult }) {
  const { colors } = useTheme();
  const [status, setStatus] = useState<Status>('closed');
  const [korrektur, setKorrektur] = useState('');
  const [kommentar, setKommentar] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setStatus('sending');
    setError(null);
    try {
      await sendFeedback({
        original: result.original,
        glossen: result.signs.map((s) => s.gloss).join(' '),
        korrektur,
        kommentar,
      });
      setStatus('sent');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Das Senden hat nicht geklappt.');
      setStatus('open');
    }
  }

  if (status === 'sent') {
    return (
      <AppText variant="small" tone="muted" accessibilityLiveRegion="polite">
        Danke. Deine Rückmeldung ist angekommen.
      </AppText>
    );
  }

  if (status === 'closed') {
    return (
      <Pressable
        onPress={() => setStatus('open')}
        accessibilityRole="button"
        hitSlop={8}
        style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}
      >
        <AppText variant="smallStrong" style={styles.underline}>
          Stimmt etwas nicht?
        </AppText>
      </Pressable>
    );
  }

  const busy = status === 'sending';
  const inputStyle = [styles.input, { color: colors.text, borderColor: colors.line, backgroundColor: colors.surface }];

  return (
    <View style={[styles.form, { borderTopColor: colors.line }]}>
      <AppText variant="bodyStrong">Was stimmt nicht?</AppText>

      <View style={styles.field}>
        <AppText variant="small" tone="muted">
          So wären die Glossen richtig (optional)
        </AppText>
        <TextInput
          value={korrektur}
          onChangeText={setKorrektur}
          placeholder="z. B. MORGEN ICH KINO GEHEN"
          placeholderTextColor={colors.muted}
          autoCapitalize="characters"
          editable={!busy}
          maxLength={2000}
          selectionColor={colors.text}
          accessibilityLabel="Richtige Glossen"
          style={inputStyle}
        />
      </View>

      <View style={styles.field}>
        <AppText variant="small" tone="muted">
          Anmerkung (optional)
        </AppText>
        <TextInput
          value={kommentar}
          onChangeText={setKommentar}
          multiline
          editable={!busy}
          maxLength={1000}
          selectionColor={colors.text}
          accessibilityLabel="Anmerkung"
          style={[inputStyle, styles.multiline]}
        />
      </View>

      {error && (
        <AppText variant="small" style={{ color: colors.danger }} accessibilityRole="alert">
          {error}
        </AppText>
      )}

      <AppText variant="caption" tone="muted">
        Gesendet werden der Satz, die Glossen und deine Angaben.
      </AppText>

      <View style={styles.buttons}>
        {busy ? (
          <View style={styles.sending}>
            <ActivityIndicator color={colors.text} />
          </View>
        ) : (
          <Button label="Senden" onPress={submit} />
        )}
        <Button label="Abbrechen" variant="outline" onPress={() => setStatus('closed')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  link: { alignSelf: 'flex-start', paddingVertical: Space.xs },
  underline: { textDecorationLine: 'underline' },
  form: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: Space.lg, gap: Space.md },
  field: { gap: Space.xs },
  input: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
    fontFamily: Font.regular,
    fontSize: 16,
    lineHeight: 22,
  },
  multiline: { minHeight: 72, textAlignVertical: 'top' },
  buttons: { flexDirection: 'row', gap: Space.sm, alignItems: 'center' },
  sending: { height: 44, minWidth: 80, alignItems: 'center', justifyContent: 'center' },
});
