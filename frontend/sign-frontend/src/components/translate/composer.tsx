import { ArrowUp, Mic } from 'lucide-react-native';
import type { ComponentRef, ReactNode, Ref } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MAX_INPUT_CHARS } from '@/api/translate';
import { IconButton } from '@/components/ui/icon-button';
import { Font, Layout, Radius, Space } from '@/constants/theme';
import { useKeyboardVisible } from '@/hooks/use-keyboard-visible';
import { useTheme } from '@/hooks/use-theme';

/** Outer spacing and the rounded box. Shared by the input and the recorder. */
export function ComposerFrame({ children, centered }: { children: ReactNode; centered?: boolean }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();

  return (
    <View
      style={[
        styles.outer,
        { paddingBottom: keyboardVisible ? Space.sm : Math.max(insets.bottom, Space.md) },
      ]}
    >
      <View
        style={[
          styles.box,
          { backgroundColor: colors.surface, borderColor: colors.line },
          centered && { alignItems: 'center' },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
  onMic: () => void;
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
  busy?: boolean;
};

/** Input bar at the bottom of the screen. Shows the mic while empty, send otherwise. */
export function Composer({ value, onChangeText, onSubmit, onMic, inputRef, busy }: Props) {
  const { colors } = useTheme();
  const hasText = value.trim().length > 0;

  return (
    <ComposerFrame>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChangeText}
        placeholder="Satz eingeben"
        placeholderTextColor={colors.muted}
        accessibilityLabel="Satz eingeben"
        multiline
        maxLength={MAX_INPUT_CHARS}
        submitBehavior="submit"
        returnKeyType="send"
        enterKeyHint="send"
        onSubmitEditing={() => hasText && !busy && onSubmit()}
        selectionColor={colors.text}
        style={[styles.input, { color: colors.text }]}
      />
      {hasText ? (
        <IconButton icon={ArrowUp} label="Übersetzen" variant="solid" size={36} disabled={busy} onPress={onSubmit} />
      ) : (
        <IconButton icon={Mic} label="Spracheingabe" size={36} disabled={busy} onPress={onMic} />
      )}
    </ComposerFrame>
  );
}

const styles = StyleSheet.create({
  outer: {
    width: '100%',
    maxWidth: Layout.maxWidth,
    alignSelf: 'center',
    paddingHorizontal: Layout.gutter,
    paddingTop: Space.sm,
  },
  box: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Space.sm,
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingVertical: Space.sm - 2,
    paddingLeft: Space.lg,
    paddingRight: Space.sm - 2,
  },
  input: {
    flex: 1,
    minHeight: 36,
    maxHeight: 120,
    paddingTop: 7,
    paddingBottom: 7,
    fontFamily: Font.regular,
    fontSize: 16,
    lineHeight: 22,
  },
});
