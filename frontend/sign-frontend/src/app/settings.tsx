import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';

import { apiConfig } from '@/api/translate';
import { LogoMark } from '@/components/brand/logo-mark';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { ScreenHeader } from '@/components/ui/screen-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Control, Layout, Space } from '@/constants/theme';
import { useBottomSpacing } from '@/hooks/use-bottom-spacing';
import { useTheme } from '@/hooks/use-theme';
import { useHistory } from '@/store/history';
import { useOffline } from '@/store/offline';
import { useSettings, type Speed, type ThemePreference } from '@/store/settings';

const SPEEDS = [
  { value: 0.25 as Speed, label: '0,25×' },
  { value: 0.5 as Speed, label: '0,5×' },
  { value: 0.75 as Speed, label: '0,75×' },
  { value: 1 as Speed, label: '1×' },
];
const THEMES = [
  { value: 'system' as ThemePreference, label: 'System' },
  { value: 'light' as ThemePreference, label: 'Hell' },
  { value: 'dark' as ThemePreference, label: 'Dunkel' },
];

export default function SettingsScreen() {
  const { colors } = useTheme();
  const bottomSpacing = useBottomSpacing(Space.xl);
  const router = useRouter();
  const { settings, set } = useSettings();
  const { entries, clear } = useHistory();
  const offline = useOffline();
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title="Einstellungen"
        left={<IconButton icon={ChevronLeft} label="Zurück" onPress={() => router.back()} />}
      />

      <ScrollView style={styles.flex} contentContainerStyle={[styles.content, { paddingBottom: bottomSpacing }]} showsVerticalScrollIndicator={false}>
        <Group title="Wiedergabe">
          <Row label="Standardtempo" stacked>
            <SegmentedControl
              options={SPEEDS}
              value={settings.speed}
              onChange={(v) => set('speed', v)}
              label="Standardtempo"
              size="md"
            />
          </Row>
          <Row label="Spiegeln" hint="Dreht die Videos um, damit du die Gebärden wie vor einem Spiegel nachmachen kannst.">
            <Toggle value={settings.mirror} onChange={(v) => set('mirror', v)} label="Videos spiegeln" />
          </Row>
          <Row label="Schleife" hint="Die Folge beginnt nach dem Ende von vorn.">
            <Toggle value={settings.loop} onChange={(v) => set('loop', v)} label="Schleife" />
          </Row>
          <Row label="Glossenzeile" hint="Zeigt die DGS-Wörter unter dem Video.">
            <Toggle value={settings.showGloss} onChange={(v) => set('showGloss', v)} label="Glossenzeile anzeigen" />
          </Row>
        </Group>

        <Group title="Offline">
          <Row
            label="Favoriten offline speichern"
            hint={offlineHint(offline.stats.count, offline.stats.bytes, offline.stats.failed, offline.syncing, settings.offlineFavorites)}
          >
            <Toggle
              value={settings.offlineFavorites}
              onChange={(v) => set('offlineFavorites', v)}
              label="Favoriten offline speichern"
            />
          </Row>
        </Group>

        <Group title="Darstellung">
          <Row label="Design" stacked>
            <SegmentedControl
              options={THEMES}
              value={settings.theme}
              onChange={(v) => set('theme', v)}
              label="Design"
              size="md"
            />
          </Row>
        </Group>

        <Group title="Verlauf">
          <Row label={`${entries.length} ${entries.length === 1 ? 'Eintrag' : 'Einträge'} auf diesem Gerät`} stacked>
            {confirmClear ? (
              <View style={styles.confirm}>
                <AppText variant="small" tone="muted">
                  Verlauf und Favoriten werden gelöscht. Das lässt sich nicht rückgängig machen.
                </AppText>
                <View style={styles.confirmButtons}>
                  <Button
                    label="Löschen"
                    variant="danger"
                    onPress={() => {
                      clear();
                      setConfirmClear(false);
                    }}
                  />
                  <Button label="Abbrechen" variant="outline" onPress={() => setConfirmClear(false)} />
                </View>
              </View>
            ) : (
              <Button
                label="Verlauf löschen"
                variant="outline"
                onPress={() => entries.length > 0 && setConfirmClear(true)}
              />
            )}
          </Row>
        </Group>

        <Group title="Über die App">
          <View style={styles.about}>
            <LogoMark width={56} />
            <AppText variant="small" tone="muted">
              Die Übersetzung in DGS entsteht maschinell und kann Fehler enthalten. Sie ersetzt keine professionelle
              Gebärdensprachdolmetschung.
            </AppText>
            <AppText variant="small" tone="muted">
              Die Gebärdenvideos stammen von SignDict. Urheber und Lizenz stehen unter dem jeweiligen Video.
            </AppText>
            <AppText variant="caption" tone="muted">
              Version {Constants.expoConfig?.version ?? '1.0.0'}
            </AppText>
            {__DEV__ && (
              <AppText variant="glossSmall" tone="muted">
                DGS: {apiConfig.dgsUrl ?? 'nicht gesetzt (Demo-Modus)'}
                {'\n'}Video: {apiConfig.videoUrl ?? 'nicht gesetzt'}
              </AppText>
            )}
          </View>
        </Group>
      </ScrollView>
    </View>
  );
}

function offlineHint(count: number, bytes: number, failed: number, syncing: boolean, enabled: boolean): string {
  if (!enabled) return 'Die Videos der Favoriten werden nicht auf dem Gerät gespeichert.';
  if (syncing) return 'Videos werden geladen …';
  const size = bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
  const stored = count === 0 ? 'Noch keine Videos gespeichert.' : `${count} ${count === 1 ? 'Video' : 'Videos'} gespeichert (${size}).`;
  return failed > 0 ? `${stored} ${failed} ließen sich nicht laden und werden später erneut versucht.` : `${stored} Favoriten laufen auch ohne Internet.`;
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <AppText variant="smallStrong" tone="muted">
        {title}
      </AppText>
      <View>{children}</View>
    </View>
  );
}

function Row({
  label,
  hint,
  stacked,
  children,
}: {
  label: string;
  hint?: string;
  stacked?: boolean;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.row,
        { borderTopColor: colors.line },
        stacked ? styles.rowStacked : styles.rowInline,
      ]}
    >
      <View style={styles.rowText}>
        <AppText>{label}</AppText>
        {hint && (
          <AppText variant="small" tone="muted">
            {hint}
          </AppText>
        )}
      </View>
      {children}
    </View>
  );
}

function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const { colors } = useTheme();
  return (
    <Switch
      value={value}
      onValueChange={onChange}
      accessibilityLabel={label}
      trackColor={{ false: colors.line, true: colors.text }}
      thumbColor={value ? colors.inverse : colors.muted}
      ios_backgroundColor={colors.line}
    />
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
    paddingBottom: Space.xxl,
    gap: Space.xl,
  },
  group: { gap: Space.sm },
  row: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: Space.md, minHeight: Control.touch + Space.lg },
  rowInline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Space.lg },
  rowStacked: { gap: Space.md },
  rowText: { flexShrink: 1, gap: 2 },
  confirm: { gap: Space.md },
  confirmButtons: { flexDirection: 'row', gap: Space.sm },
  about: { gap: Space.md },
});
