import { Text, type TextProps } from 'react-native';

import { Type, type ColorName } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type TextVariant = keyof typeof Type;

type Props = TextProps & {
  variant?: TextVariant;
  tone?: ColorName;
};

/** Single text component so every label uses the type scale and the theme. */
export function AppText({ variant = 'body', tone = 'text', style, ...rest }: Props) {
  const { colors } = useTheme();
  return <Text {...rest} style={[Type[variant], { color: colors[tone] }, style]} />;
}
