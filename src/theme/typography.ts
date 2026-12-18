import { Platform, type TextStyle } from 'react-native';

const monument = Platform.OS === 'web' ? '"Monument Extended", sans-serif' : 'Monument Extended';
export const fontFamilies = { display: monument, body: monument } as const;

export const typography = {
  display: {
    fontFamily: fontFamilies.display,
    fontSize: 40,
    fontWeight: '700',
    letterSpacing: -1.2,
    lineHeight: 44,
  },
  heading: {
    fontFamily: fontFamilies.display,
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.48,
    lineHeight: 30,
  },
  body: {
    fontFamily: fontFamilies.body,
    fontSize: 16,
    fontWeight: '400',
    lineHeight: 24,
  },
  label: {
    fontFamily: fontFamilies.body,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  caption: {
    fontFamily: fontFamilies.body,
    fontSize: 12,
    fontWeight: '400',
    lineHeight: 16,
  },
} satisfies Record<string, TextStyle>;
