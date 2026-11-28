import { Check } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import type { TranslateStep } from '@/api/translate';
import { AppText } from '@/components/ui/app-text';
import { Radius, Space } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  /** The sentence being translated. Its words are previewed on the stage. */
  text: string;
  step: TranslateStep;
  /** False when no video server is configured, so there is no second step. */
  withVideos: boolean;
};

const STEPS: { id: TranslateStep; label: string }[] = [
  { id: 'dgs', label: 'Satz in DGS übersetzen' },
  { id: 'videos', label: 'Gebärdenvideos suchen' },
];

/** After this long the user gets a hint that the server is slow, not stuck. */
const SLOW_AFTER_MS = 8000;
const WORD_MS = 700;

/**
 * Shown while a translation is running. It has the same shape as the finished
 * result: a stage with the words of the sentence stepping through, and a
 * segmented bar, so the layout does not jump when the signs arrive. Below the
 * stage the two real steps are listed with their actual state.
 */
export function LoadingView({ text, step, withVideos }: Props) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const words = useMemo(() => previewWords(text), [text]);

  const [tick, setTick] = useState(0);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (reduceMotion) return;
    const timer = setInterval(() => setTick((t) => t + 1), WORD_MS);
    return () => clearInterval(timer);
  }, [reduceMotion]);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  const active = reduceMotion ? 0 : tick % words.length;
  const steps = withVideos ? STEPS : STEPS.slice(0, 1);
  const currentLabel = STEPS.find((s) => s.id === step)?.label ?? 'Übersetze';

  return (
    <View
      style={styles.root}
      accessibilityRole="progressbar"
      accessibilityLabel={`${currentLabel} …`}
      accessibilityLiveRegion="polite"
    >
      <View
        style={[styles.stage, { backgroundColor: colors.stage }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View style={styles.center}>
          <AppText variant="glossStage" style={[styles.word, { color: colors.stageText }]} numberOfLines={2}>
            {words[active]}
          </AppText>
        </View>

        <View style={styles.caption}>
          <AppText variant="glossSmall" style={styles.captionText}>
            {step === 'videos' ? 'Suche Videos …' : 'Übersetze …'}
          </AppText>
          <View style={styles.segments}>
            {words.map((_, i) => (
              <View
                key={i}
                style={[
                  styles.segment,
                  { backgroundColor: i === active ? colors.marker : 'rgba(255,255,255,0.28)' },
                ]}
              />
            ))}
          </View>
        </View>
      </View>

      <View style={styles.steps}>
        {steps.map((s) => {
          const state = stepState(s.id, step);
          return (
            <View key={s.id} style={styles.step}>
              <StepMark state={state} />
              <AppText tone={state === 'pending' ? 'muted' : 'text'}>{s.label}</AppText>
            </View>
          );
        })}
      </View>

      {slow && (
        <AppText variant="small" tone="muted">
          Das dauert länger als sonst. Die Übersetzung kann bis zu einer Minute brauchen.
        </AppText>
      )}
    </View>
  );
}

type StepStateName = 'done' | 'active' | 'pending';

function stepState(id: TranslateStep, current: TranslateStep): StepStateName {
  const order: TranslateStep[] = ['dgs', 'videos'];
  const a = order.indexOf(id);
  const b = order.indexOf(current);
  return a < b ? 'done' : a === b ? 'active' : 'pending';
}

function StepMark({ state }: { state: StepStateName }) {
  const { colors } = useTheme();
  return (
    <View style={styles.mark}>
      {state === 'done' && <Check size={18} strokeWidth={2.25} color={colors.text} />}
      {state === 'active' && <ActivityIndicator size="small" color={colors.text} />}
      {state === 'pending' && <View style={[styles.ring, { borderColor: colors.line }]} />}
    </View>
  );
}

/** The words of the sentence in capitals, as a stand-in for the signs to come. */
function previewWords(text: string): string[] {
  const words = text
    .replace(/[.,!?;:„“"'()]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 8)
    .map((w) => w.toUpperCase());
  return words.length > 0 ? words : ['…'];
}

const styles = StyleSheet.create({
  root: { gap: Space.lg },
  stage: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Space.lg,
    paddingBottom: Space.xl,
  },
  word: { textAlign: 'center' },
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
  captionText: { color: '#FFFFFF', fontSize: 13 },
  segments: { flexDirection: 'row', gap: 3 },
  segment: { flex: 1, height: 3, borderRadius: 1 },
  steps: { gap: Space.sm },
  step: { flexDirection: 'row', alignItems: 'center', gap: Space.md, minHeight: 28 },
  mark: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5 },
});
