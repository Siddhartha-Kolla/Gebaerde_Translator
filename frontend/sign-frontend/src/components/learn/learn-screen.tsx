import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { IconButton } from '@/components/ui/icon-button';
import { ScreenHeader } from '@/components/ui/screen-header';
import { Layout, Space } from '@/constants/theme';
import { useBottomSpacing } from '@/hooks/use-bottom-spacing';
import { useTheme } from '@/hooks/use-theme';

/** Frame for the learning screens: header with back button and a scrolling content column. */
export function LearnScreen({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useTheme();
  const router = useRouter();
  const bottomSpacing = useBottomSpacing(Space.xl);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title={title}
        left={<IconButton icon={ChevronLeft} label="Zurück" onPress={() => router.back()} />}
      />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.content, { paddingBottom: bottomSpacing }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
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
    gap: Space.xl,
  },
});
