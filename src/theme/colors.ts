const brand = {
  ink: '#050F24',
  blue: '#3747A6',
  gold: '#F2BC57',
  red: '#BF2011',
  burgundy: '#8C2020',
} as const;

const neutrals = {
  white: '#FFFFFF',
  canvas: '#F8F7FA',
  referenceCanvas: '#E7E7E7',
  referenceLabel: '#969696',
  muted: '#6B6874',
  darkSurface: '#242130',
  darkMuted: '#C4BFCA',
} as const;

const adaptive = {
  blueOnDark: '#7184F6',
  redOnDark: '#EC5A4B',
} as const;

export const colors = {
  brand,
  neutrals,
  adaptive,
} as const;

export const themes = {
  light: {
    background: neutrals.canvas,
    surface: neutrals.white,
    foreground: brand.ink,
    mutedForeground: neutrals.muted,
    primary: brand.blue,
    onPrimary: neutrals.white,
    accent: brand.gold,
    onAccent: brand.ink,
    destructive: brand.red,
    onDestructive: neutrals.white,
  },
  dark: {
    background: brand.ink,
    surface: neutrals.darkSurface,
    foreground: neutrals.canvas,
    mutedForeground: neutrals.darkMuted,
    primary: brand.gold,
    onPrimary: brand.ink,
    accent: adaptive.blueOnDark,
    onAccent: brand.ink,
    destructive: adaptive.redOnDark,
    onDestructive: brand.ink,
  },
} as const;

export const lotteryTheme = {
  canvas: neutrals.referenceCanvas,
  pageLabel: neutrals.referenceLabel,
  screen: brand.ink,
  screenGlow: adaptive.blueOnDark,
  cardGradient: [brand.blue, brand.burgundy, brand.red] as const,
  sideCardGradient: [brand.blue, brand.burgundy, brand.red] as const,
  cardText: neutrals.white,
  cardMuted: '#E9DDE8',
  timerSurface: '#6E294D',
  timerBorder: '#D9B8D0',
  timerColon: '#C99BB9',
  raisedSurface: '#102b52',
  navMuted: '#9fb9de',
  button: '#82cbff',
  buttonRipple: 'rgba(27, 25, 38, 0.16)',
  buttonText: brand.ink,
  avatarGradient: [brand.gold, brand.red] as const,
  focus: brand.gold,
  homeIconCutout: brand.blue,
} as const;

export type ColorScheme = keyof typeof themes;
