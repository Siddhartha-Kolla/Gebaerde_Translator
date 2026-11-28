import { useRouter } from 'expo-router';
import { ChevronLeft, Star, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';
import { ScreenHeader } from '@/components/ui/screen-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Control, Layout, Space } from '@/constants/theme';
import { useBottomSpacing } from '@/hooks/use-bottom-spacing';
import { useTheme } from '@/hooks/use-theme';
import { useHistory, type HistoryEntry } from '@/store/history';
import { useOffline, videoUrlsOf } from '@/store/offline';
import { useSettings } from '@/store/settings';
import { useTranslation } from '@/store/translation';

type Tab = 'history' | 'favorites';
const TABS = [
  { value: 'history' as Tab, label: 'Verlauf' },
  { value: 'favorites' as Tab, label: 'Favoriten' },
];

export default function SavedScreen() {
  const { colors } = useTheme();
  const bottomSpacing = useBottomSpacing(Space.xl);
  const router = useRouter();
  const { entries, toggleFavorite, remove } = useHistory();
  const { open } = useTranslation();
  const offline = useOffline();
  const { settings } = useSettings();
  const [tab, setTab] = useState<Tab>('history');

  const list = tab === 'favorites' ? entries.filter((e) => e.favorite) : entries;

  function openEntry(entry: HistoryEntry) {
    open(entry.result);
    router.back();
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title="Gespeichert"
        left={<IconButton icon={ChevronLeft} label="Zurück" onPress={() => router.back()} />}
      />

      <FlatList
        data={list}
        keyExtractor={(e) => e.result.id}
        style={styles.flex}
        contentContainerStyle={[styles.content, { paddingBottom: bottomSpacing }]}
        ListHeaderComponent={
          <View style={styles.segment}>
            <SegmentedControl options={TABS} value={tab} onChange={setTab} label="Ansicht" size="md" />
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <AppText variant="bodyStrong">{tab === 'favorites' ? 'Noch keine Favoriten' : 'Noch nichts übersetzt'}</AppText>
            <AppText tone="muted">
              {tab === 'favorites'
                ? 'Tippe im Verlauf auf den Stern, um einen Satz hier abzulegen.'
                : 'Übersetzte Sätze erscheinen hier und bleiben auf diesem Gerät.'}
            </AppText>
          </View>
        }
        renderItem={({ item }) => (
          <View style={[styles.row, { borderTopColor: colors.line }]}>
            <Pressable
              onPress={() => openEntry(item)}
              accessibilityRole="button"
              accessibilityLabel={`Öffnen: ${item.result.original}`}
              style={({ pressed }) => [styles.main, pressed && { opacity: 0.6 }]}
            >
              <AppText numberOfLines={2}>{item.result.original}</AppText>
              <AppText variant="glossSmall" tone="muted" numberOfLines={2}>
                {item.result.signs.map((s) => s.gloss).join(' ')}
              </AppText>
              {offlineLabel(item, settings.offlineFavorites, offline) && (
                <AppText variant="caption" tone="muted">
                  {offlineLabel(item, settings.offlineFavorites, offline)}
                </AppText>
              )}
            </Pressable>
            <StarButton
              active={item.favorite}
              label={item.favorite ? 'Favorit entfernen' : 'Als Favorit speichern'}
              onPress={() => toggleFavorite(item.result.id)}
            />
            <IconButton icon={Trash2} label="Entfernen" onPress={() => remove(item.result.id)} />
          </View>
        )}
      />
    </View>
  );
}

/** Shows whether a favourite can be played without a connection. */
function offlineLabel(
  entry: HistoryEntry,
  enabled: boolean,
  offline: ReturnType<typeof useOffline>,
): string | null {
  if (!enabled || !entry.favorite || videoUrlsOf(entry.result).length === 0) return null;
  if (offline.isAvailable(entry.result)) return 'Offline verfügbar';
  return offline.syncing ? 'Wird für offline geladen …' : null;
}

function StarButton({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [styles.star, pressed && { opacity: 0.6 }]}
    >
      <Star
        size={Control.icon}
        strokeWidth={Control.iconStroke}
        color={active ? colors.text : colors.muted}
        fill={active ? colors.marker : 'none'}
      />
    </Pressable>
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
    paddingBottom: Space.xxl,
    flexGrow: 1,
  },
  segment: { paddingTop: Space.sm, paddingBottom: Space.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: Space.xs,
  },
  main: { flex: 1, gap: Space.xs, paddingVertical: Space.md, paddingRight: Space.sm },
  star: { width: Control.touch, height: Control.touch, alignItems: 'center', justifyContent: 'center' },
  empty: { paddingTop: Space.xl, gap: Space.xs },
});
