import { FlipHorizontal2, Pause, Play } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { VideoView } from 'expo-video';

import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Radius, Space, Type } from '@/constants/theme';
import { useClipPlayer } from '@/hooks/use-clip-player';
import { useTheme } from '@/hooks/use-theme';
import { useSettings, type Speed } from '@/store/settings';
import type { SignVideo } from '@/types/translation';

const SPEEDS = [
  { value: 0.25 as Speed, label: '0,25×' },
  { value: 0.5 as Speed, label: '0,5×' },
  { value: 0.75 as Speed, label: '0,75×' },
  { value: 1 as Speed, label: '1×' },
];

type Props = {
  video: SignVideo;
  /** Shown on the stage. Hide it for quizzes where the word is the answer. */
  label?: string;
  hideLabel?: boolean;
};

/** One sign on a loop, with speed, mirror and the credit line. Give it a `key` per clip. */
export function ClipPlayer({ video, label, hideLabel }: Props) {
  const { colors } = useTheme();
  const { settings, set } = useSettings();
  const [speed, setSpeed] = useState<Speed>(settings.speed);
  const [playing, setPlaying] = useState(true);
  const player = useClipPlayer(video, speed, playing);

  const credit = ['Video: ' + (video.author ?? 'unbekannt'), video.license, 'SignDict'].filter(Boolean).join(' · ');

  return (
    <View style={styles.root}>
      <View style={[styles.stage, { backgroundColor: colors.stage }]}>
        <View style={[StyleSheet.absoluteFill, settings.mirror && styles.mirrored]}>
          <VideoView
            player={player}
            style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
            contentFit="contain"
            nativeControls={false}
            surfaceType="textureView"
          />
        </View>

        <Pressable
          onPress={() => setPlaying((p) => !p)}
          accessibilityRole="button"
          accessibilityLabel={playing ? 'Pausieren' : 'Abspielen'}
          style={StyleSheet.absoluteFill}
        />

        {label && !hideLabel && (
          <View style={styles.caption} pointerEvents="none">
            <AppText variant="glossSmall" style={styles.captionText} numberOfLines={1}>
              {label}
            </AppText>
          </View>
        )}
      </View>

      <View style={styles.controls}>
        <IconButton
          icon={playing ? Pause : Play}
          label={playing ? 'Pausieren' : 'Abspielen'}
          variant="solid"
          onPress={() => setPlaying((p) => !p)}
        />
        <IconButton
          icon={FlipHorizontal2}
          label="Spiegeln"
          active={settings.mirror}
          onPress={() => set('mirror', !settings.mirror)}
        />
        <View style={styles.speed}>
          <SegmentedControl options={SPEEDS} value={speed} onChange={setSpeed} label="Tempo" />
        </View>
      </View>

      <Text
        numberOfLines={1}
        accessibilityRole={video.sourceUrl ? 'link' : undefined}
        onPress={video.sourceUrl ? () => Linking.openURL(video.sourceUrl as string) : undefined}
        style={[Type.caption, { color: colors.muted }]}
      >
        {credit}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: Space.sm },
  stage: { width: '100%', aspectRatio: 4 / 3, borderRadius: Radius.lg, overflow: 'hidden' },
  mirrored: { transform: [{ scaleX: -1 }] },
  caption: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
  },
  captionText: { color: '#FFFFFF', fontSize: 13 },
  controls: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Space.xs },
  speed: { marginLeft: 'auto' },
});
