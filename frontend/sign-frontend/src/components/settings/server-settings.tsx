import { ChevronDown, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { apiConfig, checkServer } from '@/api/translate';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Control, Font, Radius, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSettings, type Settings } from '@/store/settings';

type Field = 'dgsUrl' | 'videoUrl' | 'appToken';
type Check = Awaited<ReturnType<typeof checkServer>>;

const EXAMPLE = 'http://192.168.178.20';

/**
 * "Erweitert": lets a build point at another server without being rebuilt.
 * Empty fields fall back to the addresses the app was built with.
 */
export function ServerSettings() {
  const { colors } = useTheme();
  const { settings, set } = useSettings();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Pick<Settings, Field>>({
    dgsUrl: settings.dgsUrl,
    videoUrl: settings.videoUrl,
    appToken: settings.appToken,
  });
  const [result, setResult] = useState<{ dgs: Check; video: Check } | null>(null);
  const [testing, setTesting] = useState(false);

  function commit() {
    (['dgsUrl', 'videoUrl', 'appToken'] as const).forEach((key) => {
      if (draft[key].trim() !== settings[key]) set(key, draft[key].trim());
    });
  }

  async function test() {
    commit();
    setTesting(true);
    setResult(null);
    // Settings are applied synchronously by `set`, so the check below already uses the new values.
    const [dgs, video] = await Promise.all([checkServer('dgs'), checkServer('video')]);
    setResult({ dgs, video });
    setTesting(false);
  }

  function reset() {
    setDraft({ dgsUrl: '', videoUrl: '', appToken: '' });
    set('dgsUrl', '');
    set('videoUrl', '');
    set('appToken', '');
    setResult(null);
  }

  return (
    <View>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={[styles.header, { borderTopColor: colors.line }]}
      >
        <View style={styles.headerText}>
          <AppText>Server</AppText>
          <AppText variant="small" tone="muted">
            Adressen der Server ändern, z. B. für einen eigenen Server.
          </AppText>
        </View>
        {open ? (
          <ChevronDown size={Control.icon} color={colors.muted} strokeWidth={Control.iconStroke} />
        ) : (
          <ChevronRight size={Control.icon} color={colors.muted} strokeWidth={Control.iconStroke} />
        )}
      </Pressable>

      {open && (
        <View style={[styles.body, { borderTopColor: colors.line }]}>
          <AppText variant="small" tone="muted">
            Leere Felder nutzen die Adressen, mit denen die App gebaut wurde. Ohne Adresse für den
            Übersetzungs-Server läuft die App im Demo-Modus.
          </AppText>

          <Input
            label="Übersetzungs-Server"
            value={draft.dgsUrl}
            placeholder={apiConfig.env.dgsUrl ?? `${EXAMPLE}:8000`}
            onChangeText={(t) => setDraft((d) => ({ ...d, dgsUrl: t }))}
            onBlur={commit}
            url
          />
          <Input
            label="Video-Server"
            value={draft.videoUrl}
            placeholder={apiConfig.env.videoUrl ?? `${EXAMPLE}:8001`}
            onChangeText={(t) => setDraft((d) => ({ ...d, videoUrl: t }))}
            onBlur={commit}
            url
          />
          <Input
            label="App-Token"
            value={draft.appToken}
            placeholder={apiConfig.env.appToken ? 'Wert aus dem Build' : 'leer, wenn der Server keinen verlangt'}
            onChangeText={(t) => setDraft((d) => ({ ...d, appToken: t }))}
            onBlur={commit}
            secret
          />

          <View style={styles.buttons}>
            <Button label={testing ? 'Teste …' : 'Verbindung testen'} variant="outline" onPress={() => !testing && test()} />
            <Button label="Zurücksetzen" variant="outline" onPress={reset} />
          </View>

          {result && (
            <View style={styles.results}>
              <AppText variant="small" tone={result.dgs === 'ok' ? 'text' : 'danger'}>
                Übersetzungs-Server: {describe(result.dgs, 'Demo-Modus')}
              </AppText>
              <AppText variant="small" tone={result.video === 'ok' || result.video === 'unset' ? 'text' : 'danger'}>
                Video-Server: {describe(result.video, 'nur Glossen')}
              </AppText>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

function describe(check: Check, whenUnset: string): string {
  switch (check) {
    case 'ok':
      return 'erreichbar';
    case 'denied':
      return 'erreichbar, aber das App-Token wird abgelehnt';
    case 'unset':
      return `keine Adresse (${whenUnset})`;
    default:
      return 'nicht erreichbar';
  }
}

function Input({
  label,
  value,
  placeholder,
  onChangeText,
  onBlur,
  url,
  secret,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChangeText: (text: string) => void;
  onBlur: () => void;
  url?: boolean;
  secret?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      <AppText variant="smallStrong">{label}</AppText>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onBlur={onBlur}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        keyboardType={url ? 'url' : 'default'}
        secureTextEntry={secret}
        selectionColor={colors.text}
        style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.line }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: Space.md,
    minHeight: Control.touch + Space.lg,
  },
  headerText: { flexShrink: 1, gap: 2 },
  body: { gap: Space.md, paddingTop: Space.md, paddingBottom: Space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  field: { gap: Space.xs },
  input: {
    height: Control.touch,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Space.lg,
    fontFamily: Font.regular,
    fontSize: 16,
  },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: Space.sm },
  results: { gap: 2 },
});
