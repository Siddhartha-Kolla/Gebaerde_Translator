import {
  AtkinsonHyperlegibleNext_400Regular,
  AtkinsonHyperlegibleNext_500Medium,
  AtkinsonHyperlegibleNext_600SemiBold,
  AtkinsonHyperlegibleNext_700Bold,
} from '@expo-google-fonts/atkinson-hyperlegible-next';
import { IBMPlexMono_400Regular, IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LaunchScreen } from '@/components/launch-screen';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { HistoryProvider, useHistory } from '@/store/history';
import { OfflineProvider } from '@/store/offline';
import { SettingsProvider, useSettings } from '@/store/settings';
import { TranslationProvider } from '@/store/translation';
import { VocabularyProvider, useVocabulary } from '@/store/vocabulary';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <HistoryProvider>
          <VocabularyProvider>
            <OfflineProvider>
              <TranslationProvider>
                <Shell />
              </TranslationProvider>
            </OfflineProvider>
          </VocabularyProvider>
        </HistoryProvider>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}

function Shell() {
  const { colors, scheme } = useTheme();
  const settings = useSettings();
  const history = useHistory();
  const vocabulary = useVocabulary();

  const [fontsLoaded, fontError] = useFonts({
    [Font.regular]: AtkinsonHyperlegibleNext_400Regular,
    [Font.medium]: AtkinsonHyperlegibleNext_500Medium,
    [Font.semibold]: AtkinsonHyperlegibleNext_600SemiBold,
    [Font.bold]: AtkinsonHyperlegibleNext_700Bold,
    [Font.mono]: IBMPlexMono_400Regular,
    [Font.monoMedium]: IBMPlexMono_500Medium,
  });

  const ready = (fontsLoaded || fontError !== null) && settings.ready && history.ready && vocabulary.ready;
  const [launchDone, setLaunchDone] = useState(false);
  const onLaunchDone = useCallback(() => setLaunchDone(true), []);

  // The app mounts as soon as it is ready. The launch screen stays on top until its exit animation ends.
  return (
    <>
      {ready && <Themed dark={scheme === 'dark'} background={colors.background} text={colors.text} line={colors.line} />}
      {!launchDone && <LaunchScreen ready={ready} onDone={onLaunchDone} />}
    </>
  );
}

function Themed({ dark, background, text, line }: { dark: boolean; background: string; text: string; line: string }) {
  const base = dark ? DarkTheme : DefaultTheme;
  const theme = { ...base, colors: { ...base.colors, background, card: background, text, border: line } };

  return (
    <ThemeProvider value={theme}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: background } }} />
    </ThemeProvider>
  );
}
