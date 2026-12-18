import { AppText as Text } from '@/components/app-text';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, Defs, RadialGradient, Stop, Ellipse } from 'react-native-svg';
import { useGame } from '@/components/game';
import { GachaMachine } from '@/components/gacha-machine';
import { fontFamilies, lotteryTheme } from '@/theme';

export default function HomeScreen() {
  const { muted, toggleMusic, wallet, record } = useGame();
  const [height, setHeight] = useState(0);
  return (
    <LinearGradient
      colors={['#0a2042', '#050f24', '#0a1f48', lotteryTheme.screen]}
      locations={[0, 0.34, 0.75, 1]}
      style={{ flex: 1 }}
    >
      <StatusBar style="light" />
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <RadialGradient id="halo">
              <Stop offset="0" stopColor="#126cff" stopOpacity={0.48} />
              <Stop offset="1" stopColor="#126cff" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx="50%" cy="46%" rx="57%" ry="39%" fill="url(#halo)" />
        </Svg>
        <View style={styles.controls}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={muted ? 'Unmute music' : 'Mute music'}
            onPress={toggleMusic}
            style={styles.chip}
          >
            <LinearGradient colors={['#bbe5ff36', '#64aaff0a']} style={StyleSheet.absoluteFill} />
            <Svg
              width={24}
              height={24}
              viewBox="0 0 24 24"
              fill="none"
              stroke="#d7eeff"
              strokeWidth={2.3}
              strokeLinecap="round"
            >
              <Path d="M9 17V6l11-3v11M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 14a3 3 0 1 1-6 0 3 3 0 1 1 6 0" />
              {muted && <Path d="M3 3l18 18" stroke="#88caff" strokeWidth={3} />}
            </Svg>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={wallet.connecting}
            style={[styles.chip, { maxWidth: '78%', paddingHorizontal: 16 }]}
            onPress={() => (wallet.address ? router.navigate('/profile') : wallet.connect())}
          >
            <LinearGradient colors={['#bbe5ff36', '#64aaff0a']} style={StyleSheet.absoluteFill} />
            <Svg
              width={21}
              height={21}
              viewBox="0 0 24 24"
              fill="none"
              stroke="#c5e6ff"
              strokeWidth={1.8}
              strokeLinejoin="round"
            >
              <Path d="M20 10V8Q20 6 18 6H5Q2 6 3 4L16 2Q18 2 18 4V6M3 5V18Q3 21 6 21H18Q20 21 20 19V16M22 10H16A3 3 0 0 0 16 16H22Z" />
              <Path d="M16 13h1" />
            </Svg>
            <Text adjustsFontSizeToFit numberOfLines={1} style={styles.amount}>
              {wallet.address
                ? wallet.balance || 'Loading…'
                : wallet.connecting
                  ? 'Connecting…'
                  : 'Connect wallet'}
            </Text>
          </Pressable>
        </View>
        {!!wallet.error && <Text style={styles.error}>{wallet.error}</Text>}
        <View
          style={styles.stage}
          onLayout={({ nativeEvent: { layout } }) =>
            setHeight(Math.max(0, Math.min(layout.width * 1.04, (layout.height - 80) * 0.78, 430)))
          }
        >
          {height > 0 && (
            <GachaMachine
              height={height}
              onRoll={record}
              renderButton={(roll, rolling) => (
                <Pressable
                  disabled={rolling}
                  accessibilityRole="button"
                  onPress={roll}
                  style={({ pressed }) => [
                    styles.button,
                    pressed && { transform: [{ translateY: 3 }] },
                  ]}
                >
                  <LinearGradient colors={['#54c4ff', '#167aff', '#1246da']} style={styles.face}>
                    <View style={styles.shine} />
                    <Text style={styles.label}>{rolling ? 'ROLLING…' : 'ROLL PACK'}</Text>
                  </LinearGradient>
                </Pressable>
              )}
            />
          )}
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%', maxWidth: 540, alignSelf: 'center' },
  controls: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 9,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  chip: {
    backgroundColor: '#78baff14',
    height: 46,
    minWidth: 46,
    borderWidth: 1,
    borderColor: '#a8d8ff55',
    borderTopColor: '#cbedff99',
    borderRadius: 24,
    overflow: 'hidden',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  amount: {
    fontFamily: fontFamilies.display,
    fontWeight: '900',
    fontSize: 15,
    color: '#eaf7ff',
    flexShrink: 1,
  },
  error: { color: '#a6d6ff', textAlign: 'right', marginHorizontal: 20, marginTop: 6 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'space-evenly' },
  button: {
    width: '66%',
    maxWidth: 315,
    backgroundColor: '#1749ad',
    borderWidth: 1,
    borderColor: '#79c6ff',
    boxShadow: '0 8px 28px #096aff55',
    borderRadius: 38,
    padding: 1,
    paddingBottom: 4,
  },
  face: {
    borderRadius: 34,
    height: 56,
    borderWidth: 1,
    borderColor: '#b4e8ff91',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  shine: {
    position: 'absolute',
    top: 2,
    width: '82%',
    height: 2,
    borderRadius: 4,
    backgroundColor: '#d1f2ff88',
  },
  label: {
    color: 'white',
    fontFamily: fontFamilies.display,
    fontSize: 21,
    letterSpacing: 1,
    fontWeight: '900',
    textShadowColor: '#083799',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 1,
  },
});
