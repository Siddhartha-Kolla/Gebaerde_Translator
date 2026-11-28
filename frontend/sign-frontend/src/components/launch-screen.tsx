import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';

import { arc, handsDark, handsLight, MARK_ASPECT } from '@/components/brand/logo-mark';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

// Same size as the logo of the native splash (imageWidth in app.json), so the hand-over is invisible.
const MARK_W = 150;
const MARK_H = MARK_W / MARK_ASPECT;

/** The arc dims to this opacity and back while the app loads. */
const PULSE_LOW = 0.4;
const PULSE_MS = 700;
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
 * Animated start screen. It takes over from the native splash with the same logo: the hands and
 * the amber arc above them. While the app loads the arc glows slowly, like a bridge being built.
 * When the app is ready (and the animation has been visible for a moment) the logo lifts and
 * fades, then the background fades out to reveal the app underneath.
 */
export function LaunchScreen({ ready, onDone }: Props) {
  const { colors, scheme } = useTheme();
  const reduceMotion = useReducedMotion();
  const [pulse] = useState(() => new Animated.Value(1));
  const [exit] = useState(() => new Animated.Value(0));
  const [minElapsed, setMinElapsed] = useState(false);

  // Keep the latest callback without restarting the exit animation when its identity changes.
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  });

  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: PULSE_LOW,
          duration: PULSE_MS,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: PULSE_MS,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, pulse]);

  useEffect(() => {
    const timer = setTimeout(() => setMinElapsed(true), reduceMotion ? MIN_VISIBLE_REDUCED_MS : MIN_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [reduceMotion]);

  useEffect(() => {
    if (!ready || !minElapsed) return;
    pulse.stopAnimation();
    const animation = Animated.parallel([
      Animated.timing(exit, {
        toValue: 1,
        duration: reduceMotion ? EXIT_REDUCED_MS : EXIT_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      // The arc settles at full brightness while the logo leaves.
      Animated.timing(pulse, { toValue: 1, duration: 200, useNativeDriver: true }),
    ]);
    animation.start(({ finished }) => {
      if (finished) onDoneRef.current();
    });
    return () => animation.stop();
  }, [ready, minElapsed, reduceMotion, exit, pulse]);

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
      <Animated.View style={[styles.mark, { opacity: markOpacity, transform: [{ scale: markScale }] }]}>
        <Image source={scheme === 'dark' ? handsDark : handsLight} contentFit="contain" style={styles.layer} />
        <Animated.View style={[styles.layer, styles.overlay, { opacity: pulse }]}>
          <Image source={arc} contentFit="contain" style={styles.layer} />
        </Animated.View>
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
  mark: { width: MARK_W, height: MARK_H },
  layer: { width: MARK_W, height: MARK_H },
  overlay: { position: 'absolute', left: 0, top: 0 },
});
