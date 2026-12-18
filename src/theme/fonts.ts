import { Unbounded_400Regular } from '@expo-google-fonts/unbounded/400Regular';
import { Unbounded_600SemiBold } from '@expo-google-fonts/unbounded/600SemiBold';
import { Unbounded_800ExtraBold } from '@expo-google-fonts/unbounded/800ExtraBold';
import type { FontSource } from 'expo-font';

const files = require.context('../../assets/fonts', true, /monument[ _-]*extended.*\.(otf|ttf)$/i);
const names = files.keys().filter((name) => !/italic|oblique/i.test(name));
const regular = names.find((name) => /regular/i.test(name)) ?? names[0];
const bold = names.find((name) => /bold|black|heavy/i.test(name));

export const appFonts: Record<string, FontSource> = {
  Unbounded_400Regular,
  Unbounded_600SemiBold,
  Unbounded_800ExtraBold,
};
if (regular) appFonts['Monument Extended'] = files(regular);
if (bold) appFonts['Monument Extended Bold'] = files(bold);

export const fontFaces = {
  regular: regular ? 'Monument Extended' : 'Unbounded_400Regular',
  semibold: bold
    ? 'Monument Extended Bold'
    : regular
      ? 'Monument Extended'
      : 'Unbounded_600SemiBold',
  bold: bold ? 'Monument Extended Bold' : regular ? 'Monument Extended' : 'Unbounded_800ExtraBold',
};
