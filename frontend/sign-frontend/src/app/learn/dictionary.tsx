import { BookmarkCheck, BookmarkPlus, Search, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { searchDictionary, type DictionaryEntry } from '@/api/dictionary';
import { ClipPlayer } from '@/components/learn/clip-player';
import { LearnScreen } from '@/components/learn/learn-screen';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { ToggleChip } from '@/components/ui/toggle-chip';
import { Control, Font, Radius, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useVocabulary } from '@/store/vocabulary';

type State =
  | { status: 'idle' }
  | { status: 'loading'; query: string }
  | { status: 'done'; query: string; results: DictionaryEntry[] }
  | { status: 'error'; query: string; message: string };

const SUGGESTIONS = ['Hallo', 'Danke', 'Bahnhof', 'Familie'];
const DEBOUNCE_MS = 450;

export default function DictionaryScreen() {
  const { colors } = useTheme();
  const vocabulary = useVocabulary();
  const [query, setQuery] = useState('');
  const [state, setState] = useState<State>({ status: 'idle' });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const term = query.trim();

  // Search a moment after the last keystroke. Older searches are cancelled.
  useEffect(() => {
    if (!term) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setState({ status: 'loading', query: term });
      searchDictionary(term, controller.signal)
        .then((results) => {
          if (controller.signal.aborted) return;
          setSelectedId(null);
          setState({ status: 'done', query: term, results });
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          setState({
            status: 'error',
            query: term,
            message: error instanceof Error ? error.message : 'Die Suche hat nicht geklappt.',
          });
        });
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, attempt]);

  const current = term && state.status !== 'idle' && state.query === term ? state : null;
  const results = current?.status === 'done' ? current.results : [];
  const selected = results.find((r) => r.id === selectedId) ?? results[0] ?? null;
  const exact = results.filter((r) => r.exact);
  const similar = results.filter((r) => !r.exact);
  const saved = selected ? vocabulary.has(selected.video.url) : false;

  return (
    <LearnScreen title="Wörterbuch">
      <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <Search size={20} strokeWidth={Control.iconStroke} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Wort suchen, z. B. Kino"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Wort suchen"
          autoCorrect={false}
          returnKeyType="search"
          selectionColor={colors.text}
          style={[styles.input, { color: colors.text }]}
        />
        {query.length > 0 && <IconButton icon={X} label="Eingabe löschen" size={36} onPress={() => setQuery('')} />}
      </View>

      {!term && (
        <View style={styles.block}>
          <AppText tone="muted">
            Gib ein Wort ein. Du siehst alle Gebärden dazu. Mehrere Einträge sind Varianten, oft aus verschiedenen
            Regionen.
          </AppText>
          <View style={styles.suggestions}>
            {SUGGESTIONS.map((word) => (
              <Pressable
                key={word}
                onPress={() => setQuery(word)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.suggestion, { borderColor: colors.line }, pressed && { opacity: 0.6 }]}
              >
                <AppText variant="smallStrong">{word}</AppText>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {term !== '' && (!current || current.status === 'loading') && (
        <View style={styles.status} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.muted} />
          <AppText tone="muted">Suche …</AppText>
        </View>
      )}

      {current?.status === 'error' && (
        <View style={[styles.error, { borderLeftColor: colors.danger }]} accessibilityRole="alert">
          <AppText variant="bodyStrong">Das hat nicht geklappt.</AppText>
          <AppText tone="muted">{current.message}</AppText>
          <Button label="Erneut versuchen" onPress={() => setAttempt((a) => a + 1)} />
        </View>
      )}

      {current?.status === 'done' && results.length === 0 && (
        <View style={styles.block}>
          <AppText variant="bodyStrong">Kein Eintrag für „{term}“</AppText>
          <AppText tone="muted">
            Prüfe die Schreibweise oder probiere die Grundform, zum Beispiel „gehen“ statt „ging“.
          </AppText>
        </View>
      )}

      {selected && (
        <View style={styles.block}>
          <ClipPlayer key={selected.video.url} video={selected.video} label={selected.text} />
          <View style={styles.save}>
            <ToggleChip
              icon={saved ? BookmarkCheck : BookmarkPlus}
              label={saved ? 'In Vokabeln' : 'Zu Vokabeln'}
              active={saved}
              onPress={() =>
                saved ? vocabulary.remove(selected.video.url) : vocabulary.add(selected.text, selected.video)
              }
            />
          </View>
        </View>
      )}

      {results.length > 1 && (
        <View style={styles.block}>
          <Group title="Treffer" entries={exact} selectedId={selected?.id ?? null} onSelect={setSelectedId} />
          <Group
            title="Ähnliche Einträge"
            entries={similar}
            selectedId={selected?.id ?? null}
            onSelect={setSelectedId}
          />
        </View>
      )}
    </LearnScreen>
  );
}

function Group({
  title,
  entries,
  selectedId,
  onSelect,
}: {
  title: string;
  entries: DictionaryEntry[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const { colors } = useTheme();
  if (entries.length === 0) return null;
  return (
    <View>
      <AppText variant="smallStrong" tone="muted" style={styles.groupTitle}>
        {title}
      </AppText>
      {entries.map((entry) => (
        <Pressable
          key={entry.id}
          onPress={() => onSelect(entry.id)}
          accessibilityRole="button"
          accessibilityState={{ selected: entry.id === selectedId }}
          style={({ pressed }) => [
            styles.row,
            { borderTopColor: colors.line },
            entry.id === selectedId && { backgroundColor: colors.surface },
            pressed && { opacity: 0.6 },
          ]}
        >
          <AppText numberOfLines={2} style={styles.rowText}>
            {entry.text}
          </AppText>
          {entry.video.license && (
            <AppText variant="caption" tone="muted">
              {entry.video.license}
            </AppText>
          )}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingLeft: Space.md,
    paddingRight: Space.xs,
    minHeight: Control.touch,
  },
  input: { flex: 1, paddingVertical: Space.sm, fontFamily: Font.regular, fontSize: 16, lineHeight: 22 },
  block: { gap: Space.md },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: Space.sm },
  suggestion: {
    height: Control.compact + 4,
    justifyContent: 'center',
    paddingHorizontal: Space.md,
    borderWidth: 1,
    borderRadius: Radius.md,
  },
  status: { flexDirection: 'row', alignItems: 'center', gap: Space.md },
  error: { borderLeftWidth: 3, paddingLeft: Space.lg, gap: Space.sm, alignItems: 'flex-start' },
  save: { flexDirection: 'row' },
  groupTitle: { paddingBottom: Space.xs },
  row: {
    minHeight: Control.touch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.md,
    paddingHorizontal: Space.sm,
    paddingVertical: Space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1 },
});
