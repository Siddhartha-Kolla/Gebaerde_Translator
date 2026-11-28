import { Stack } from 'expo-router';

import { useTheme } from '@/hooks/use-theme';

/** The learning screens form their own stack. Each screen draws its own header. */
export default function LearnLayout() {
  const { colors } = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
