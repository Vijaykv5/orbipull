import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { AppText as Text } from './app-text';
import { fontFamilies } from '@/theme';

export function BrandMark() {
  const { width } = useWindowDimensions();
  const iconOnly = width < 375;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Orbipull home"
      onPress={() => router.navigate('/')}
      style={[styles.brand, iconOnly && styles.iconOnly]}
    >
      <Image
        source={require('../../assets/images/orbipull.png')}
        resizeMode="contain"
        style={styles.icon}
      />
      {!iconOnly && (
        <View style={styles.wordmark}>
          <Text style={styles.line}>ORBI</Text>
          <Text style={[styles.line, styles.second]}>PULL</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    minWidth: 107,
    height: 46,
    gap: 4,
  },
  iconOnly: { minWidth: 39 },
  icon: { width: 39, height: 39 },
  wordmark: { justifyContent: 'center' },
  line: {
    fontFamily: fontFamilies.display,
    fontSize: 10,
    fontWeight: '900',
    lineHeight: 12,
    letterSpacing: -0.5,
    color: '#f4fbff',
  },
  second: { color: '#81d5ff' },
});
