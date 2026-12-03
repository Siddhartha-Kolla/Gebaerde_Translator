import { Play } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { VideoView, type VideoPlayer } from 'expo-video';

import { AppText } from '@/components/ui/app-text';
import { Radius, Space } from '@/constants/theme';
import { useApiConfig } from '@/hooks/use-api-config';
import { useTheme } from '@/hooks/use-theme';
import type { SignItem } from '@/types/translation';

type Props = {
  /** Two players take turns, so the next clip is ready before the current one ends. */
  players: readonly [VideoPlayer, VideoPlayer];
  active: 0 | 1;
  signs: SignItem[];
  index: number;
  playing: boolean;
  /** True while a clip is shown. Otherwise the gloss is shown as text. */
  hasVideo: boolean;
  onToggle: () => void;
  /** Flip the video, so learners can copy the signer as in a mirror. */
  mirror?: boolean;
  /** Hide the name of the sign, for exercises where it is the answer. */
  hideLabel?: boolean;
};

/**
 * The sign display. Shows the clip of the current sign, or the gloss as text
 * when there is no clip. A segmented bar at the bottom has one segment per
 * sign, the current one in the marker colour.
 */
export function SignStage({ players, active, signs, index, playing, hasVideo, onToggle, mirror, hideLabel }: Props) {
  const { colors } = useTheme();
  const { videoUrl } = useApiConfig();
  const sign = signs[index];
  const reason = fallbackReason(sign, videoUrl !== null);

  return (
    <View style={[styles.stage, { backgroundColor: colors.stage }]}>
      {/* Both players stay mounted. The one that is not playing is hidden but already holds the next clip. */}
      <View style={[StyleSheet.absoluteFill, mirror && styles.mirrored]}>
        {players.map((player, slot) => (
          <VideoView
            key={slot}
            player={player}
            // width/height: a web <video> keeps its intrinsic size under absoluteFill and would be cropped.
            style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', opacity: slot === active ? 1 : 0 }]}
            contentFit="contain"
            nativeControls={false}
            surfaceType="textureView"
          />
        ))}
      </View>

      {!hasVideo && (
        <View style={[styles.fallback, { backgroundColor: colors.stage }]}>
          <AppText variant="glossStage" style={[styles.fallbackGloss, { color: colors.stageText }]}>
            {hideLabel ? '?' : sign.gloss}
          </AppText>
          {reason && (
            <AppText variant="small" style={{ color: colors.stageText, opacity: 0.7 }}>
              {reason}
            </AppText>
          )}
        </View>
      )}

      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={playing ? 'Pausieren' : 'Abspielen'}
        style={StyleSheet.absoluteFill}
      >
        {!playing && hasVideo && (
          <View style={styles.pausedWrap}>
            <View style={styles.paused}>
              <Play size={24} color="#FFFFFF" fill="#FFFFFF" strokeWidth={1.75} />
            </View>
          </View>
        )}
      </Pressable>

      <View style={styles.caption} pointerEvents="none">
        <View style={styles.captionRow}>
          <AppText variant="glossSmall" style={[styles.captionText, { color: '#FFFFFF' }]} numberOfLines={1}>
            {hideLabel ? '' : sign.spelledWord ? `${sign.gloss}  ·  ${sign.spelledWord}` : sign.gloss}
          </AppText>
          <AppText variant="caption" style={[styles.counter, { color: '#FFFFFF' }]}>
            {index + 1} / {signs.length}
          </AppText>
        </View>
        <View style={styles.segments} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {signs.map((s, i) => (
            <View
              key={s.id}
              style={[
                styles.segment,
                {
                  backgroundColor:
                    i === index ? colors.marker : i < index ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.28)',
                },
              ]}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

/** Why no clip is shown. Nothing to explain while no video server is in use. */
function fallbackReason(sign: SignItem, hasVideoServer: boolean): string | null {
  if (sign.type === 'fingeralphabet') return 'Wird buchstabiert';
  if (sign.video) return 'Das Video konnte nicht geladen werden';
  return hasVideoServer ? 'Kein Video gefunden' : null;
}

const styles = StyleSheet.create({
  mirrored: { transform: [{ scaleX: -1 }] },
  stage: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  fallback: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.sm,
    paddingHorizontal: Space.lg,
    paddingBottom: Space.xl,
  },
  fallbackGloss: { textAlign: 'center' },
  pausedWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  paused: {
    width: 56,
    height: 56,
    borderRadius: Radius.lg,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: Space.md,
    paddingTop: Space.sm,
    paddingBottom: Space.md,
    gap: Space.sm,
  },
  captionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Space.md },
  captionText: { flex: 1, fontSize: 13 },
  counter: { fontVariant: ['tabular-nums'] },
  segments: { flexDirection: 'row', gap: 3 },
  segment: { flex: 1, height: 3, borderRadius: 1 },
});
