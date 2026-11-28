import { ArrowUp } from 'lucide-react-native';
import { StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MAX_INPUT_CHARS } from '@/api/translate';
import { IconButton } from '@/components/ui/icon-button';
import { Font, Layout, Radius, Space } from '@/constants/theme';
import { useKeyboardVisible } from '@/hooks/use-keyboard-visible';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
  busy?: boolean;
};

/** Input bar at the bottom of the screen. */
export function Composer({ value, onChangeText, onSubmit, busy }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();
  const canSend = value.trim().length > 0 && !busy;

  return (
    <View
      style={[
        styles.outer,
        { paddingBottom: keyboardVisible ? Space.sm : Math.max(insets.bottom, Space.md) },
      ]}
    >
      <View style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <TextInput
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
          onSubmitEditing={() => canSend && onSubmit()}
          selectionColor={colors.text}
          style={[styles.input, { color: colors.text }]}
        />
        <IconButton
          icon={ArrowUp}
          label="Übersetzen"
          variant="solid"
          size={36}
          disabled={!canSend}
          onPress={onSubmit}
        />
      </View>
    </View>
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
