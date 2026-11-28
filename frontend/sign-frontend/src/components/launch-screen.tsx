import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

// Same proportions as assets/images/splash-icon.png (shown at 150 px width by the native splash),
// so the hand-over from the native splash to this screen is invisible.
const MARK_W = 150;
const MARK_H = 112.5;
const RADIUS = 15;
const PAD = 7.5;
const GAP = 3;
const SEG_H = 3;
const SEGMENTS = 5;
const SEG_W = (MARK_W - 2 * PAD - GAP * (SEGMENTS - 1)) / SEGMENTS;
const STEP = SEG_W + GAP;

const SWEEP_MS = 1500;
const MIN_VISIBLE_MS = 1800;
const MIN_VISIBLE_REDUCED_MS = 400;
const EXIT_MS = 450;
const EXIT_REDUCED_MS = 200;

type Props = {
  /** True once fonts, settings and history are loaded and the app can be shown. */
  ready: boolean;
  onDone: () => void;
};

/**
 * Animated start screen. It takes over from the native splash with the same
 * mark: a stage block with a segmented bar whose yellow segment sweeps across
 * while the app loads. When the app is ready (and the animation has been
 * visible for a moment) the mark lifts and fades, then the background fades
 * out to reveal the app underneath.
 */
export function LaunchScreen({ ready, onDone }: Props) {
  const { colors, scheme } = useTheme();
  const reduceMotion = useReducedMotion();
  const [sweep] = useState(() => new Animated.Value(0));
  const [exit] = useState(() => new Animated.Value(0));
  const [minElapsed, setMinElapsed] = useState(false);

  // Keep the latest callback without restarting the exit animation when its identity changes.
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  });

  // Keep the yellow segment moving until the exit starts.
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(sweep, {
          toValue: SEGMENTS - 1,
          duration: SWEEP_MS,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(sweep, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, sweep]);

  useEffect(() => {
    const timer = setTimeout(() => setMinElapsed(true), reduceMotion ? MIN_VISIBLE_REDUCED_MS : MIN_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [reduceMotion]);

  useEffect(() => {
    if (!ready || !minElapsed) return;
    const animation = Animated.timing(exit, {
      toValue: 1,
      duration: reduceMotion ? EXIT_REDUCED_MS : EXIT_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished) onDoneRef.current();
    });
    return () => animation.stop();
  }, [ready, minElapsed, reduceMotion, exit]);

  const markOpacity = exit.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: 'clamp' });
  const markScale = exit.interpolate({ inputRange: [0, 1], outputRange: [1, reduceMotion ? 1 : 1.12] });
  const backgroundOpacity = exit.interpolate({ inputRange: [0.3, 1], outputRange: [1, 0], extrapolate: 'clamp' });

  return (
    <Animated.View
      style={[styles.root, { backgroundColor: colors.background, opacity: backgroundOpacity }]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="SignBridge startet"
      // Hide the native splash once this screen is on screen, so there is no gap.
      onLayout={() => SplashScreen.hideAsync().catch(() => {})}
    >
      <Animated.View
        style={[
          styles.mark,
          { backgroundColor: scheme === 'dark' ? '#2F4D4C' : '#28403F' },
          { opacity: markOpacity, transform: [{ scale: markScale }] },
        ]}
      >
        <View style={styles.segments}>
          {Array.from({ length: SEGMENTS }, (_, i) => (
            <View key={i} style={styles.segment} />
          ))}
          <Animated.View
            style={[
              styles.segment,
              styles.marker,
              { backgroundColor: colors.marker, transform: [{ translateX: Animated.multiply(sweep, STEP) }] },
            ]}
          />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    zIndex: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: {
    width: MARK_W,
    height: MARK_H,
    borderRadius: RADIUS,
    overflow: 'hidden',
  },
  segments: {
    position: 'absolute',
    left: PAD,
    bottom: PAD,
    flexDirection: 'row',
    gap: GAP,
  },
  segment: {
    width: SEG_W,
    height: SEG_H,
    borderRadius: 1,
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  marker: { position: 'absolute', left: 0, top: 0 },
});
