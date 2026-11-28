import { Square, X } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';
import { Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { VoiceStatus } from '@/hooks/use-voice-input';

import { ComposerFrame } from './composer';

type Props = {
  status: Exclude<VoiceStatus, 'idle'>;
  durationMs: number;
  /** 0 to 1 */
  level: number;
  onStop: () => void;
  onCancel: () => void;
};

/** Replaces the input bar while recording and while the text is being recognised. */
export function RecorderBar({ status, durationMs, level, onStop, onCancel }: Props) {
  const { colors } = useTheme();
  const recording = status === 'recording';

  return (
    <ComposerFrame centered>
      <IconButton icon={X} label="Aufnahme verwerfen" size={36} onPress={onCancel} />

      <View style={styles.middle} accessibilityLiveRegion="polite">
        {recording ? (
          <>
            <Meter level={level} color={colors.text} />
            <AppText variant="smallStrong" style={styles.time} accessibilityLabel={`Aufnahme läuft, ${formatTime(durationMs)}`}>
              {formatTime(durationMs)}
            </AppText>
          </>
        ) : (
          <>
            <ActivityIndicator color={colors.muted} />
            <AppText tone="muted">Erkenne Sprache …</AppText>
          </>
        )}
      </View>

      {recording ? (
        <IconButton icon={Square} label="Aufnahme beenden" variant="solid" size={36} onPress={onStop} />
      ) : (
        <View style={styles.placeholder} />
      )}
    </ComposerFrame>
  );
}

/** Five bars that follow the input level. */
function Meter({ level, color }: { level: number; color: string }) {
  const shape = [0.5, 0.8, 1, 0.75, 0.55];
  return (
    <View style={styles.meter} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {shape.map((factor, i) => (
        <View key={i} style={[styles.bar, { backgroundColor: color, height: 4 + level * 20 * factor }]} />
      ))}
    </View>
  );
}

function formatTime(ms: number): string {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  middle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Space.md, minHeight: 36 },
  meter: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 24 },
  bar: { width: 3, borderRadius: 1 },
  time: { fontVariant: ['tabular-nums'] },
  placeholder: { width: 36, height: 36 },
});
