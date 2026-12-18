import { isLoaded } from 'expo-font';
import { StyleSheet, Text, type TextProps } from 'react-native';
import { fontFamilies } from '@/theme';

export function AppText({ style, ...props }: TextProps) {
  const weight = StyleSheet.flatten(style)?.fontWeight;
  const heavy = weight === 'bold' || Number(weight) >= 600;
  const face = heavy && isLoaded('Monument Extended Bold')
    ? 'Monument Extended Bold'
    : isLoaded('Monument Extended') ? 'Monument Extended' : null;
  return (
    <Text {...props} style={[
      { fontFamily: fontFamilies.body }, style,
      face && { fontFamily: face, fontWeight: 'normal' },
    ]} />
  );
}
