/**
 * Design tokens for SignBridge. Everything visual (colour, type, spacing,
 * radius, control sizes) comes from here so screens stay consistent.
 *
 * One accent colour ("marker") is reserved for the sign that is currently
 * playing. Buttons and selected states use ink on paper instead.
 */

export const Colors = {
  light: {
    background: '#EFF1EF',
    surface: '#F7F8F6',
    text: '#12201D',
    muted: '#4B5A56',
    line: '#CBD2CE',
    inverse: '#EFF1EF', // text on top of `text`-coloured fills
    stage: '#28403F',
    stageText: '#EAF0EE',
    marker: '#F2B01E',
    markerText: '#12201D',
    danger: '#A8261E',
  },
  dark: {
    background: '#0F1A18',
    surface: '#16231F',
    text: '#E8EEEB',
    muted: '#9FB0AA',
    line: '#2A3A36',
    inverse: '#0F1A18',
    stage: '#1B2E2E',
    stageText: '#EAF0EE',
    marker: '#F2B01E',
    markerText: '#12201D',
    danger: '#F2867F',
  },
} as const;

export type ThemeColors = { [K in keyof typeof Colors.light]: string };
export type ColorName = keyof ThemeColors;

/** Font family names as registered in the root layout. */
export const Font = {
  regular: 'AtkinsonHyperlegibleNext_400Regular',
  medium: 'AtkinsonHyperlegibleNext_500Medium',
  semibold: 'AtkinsonHyperlegibleNext_600SemiBold',
  bold: 'AtkinsonHyperlegibleNext_700Bold',
  mono: 'IBMPlexMono_400Regular',
  monoMedium: 'IBMPlexMono_500Medium',
} as const;

/** Type scale: 12 / 14 / 16 / 20 / 28. Glossen use the mono face. */
export const Type = {
  display: { fontFamily: Font.semibold, fontSize: 28, lineHeight: 34, letterSpacing: -0.4 },
  title: { fontFamily: Font.semibold, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  body: { fontFamily: Font.regular, fontSize: 16, lineHeight: 23 },
  bodyStrong: { fontFamily: Font.semibold, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: Font.regular, fontSize: 14, lineHeight: 20 },
  smallStrong: { fontFamily: Font.medium, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: Font.regular, fontSize: 12, lineHeight: 16 },
  gloss: { fontFamily: Font.monoMedium, fontSize: 16, lineHeight: 34 },
  glossSmall: { fontFamily: Font.mono, fontSize: 12, lineHeight: 17 },
  glossStage: { fontFamily: Font.monoMedium, fontSize: 28, lineHeight: 34 },
} as const;

/** 4-pt spacing scale. */
export const Space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const Radius = {
  sm: 6,
  md: 10,
  lg: 16,
} as const;

/** Sizes shared by interactive elements. */
export const Control = {
  /** Minimum touch target. */
  touch: 44,
  /** Compact controls such as the speed selector. */
  compact: 32,
  icon: 22,
  iconStroke: 1.75,
} as const;

export const Layout = {
  /** Horizontal screen padding. */
  gutter: 20,
  /** Content never gets wider than this (tablets, web). */
  maxWidth: 640,
} as const;
