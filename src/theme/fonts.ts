import type { FontSource } from 'expo-font';

const files = require.context('../../assets/fonts', false, /monument[ _-]*extended.*\.(otf|ttf)$/i);
const names = files.keys().filter(name => !/italic|oblique/i.test(name));
const regular = names.find(name => /regular/i.test(name)) ?? names[0];
const bold = names.find(name => /bold|black|heavy/i.test(name));

export const monumentFonts: Record<string, FontSource> = {};
if (regular) monumentFonts['Monument Extended'] = files(regular);
if (bold) monumentFonts['Monument Extended Bold'] = files(bold);
