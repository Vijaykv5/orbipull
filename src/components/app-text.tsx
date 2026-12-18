import { StyleSheet, Text, type TextProps } from 'react-native';
import { fontFaces } from '@/theme/fonts';

export function AppText({ style, ...props }: TextProps) {
  const weight = StyleSheet.flatten(style)?.fontWeight;
  const fontFamily =
    weight === 'bold' || Number(weight) >= 800
      ? fontFaces.bold
      : Number(weight) >= 500
        ? fontFaces.semibold
        : fontFaces.regular;
  return <Text {...props} style={[style, { fontFamily, fontWeight: 'normal' }]} />;
}
