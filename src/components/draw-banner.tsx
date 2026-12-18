import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AppText as Text } from './app-text';
import { useGame } from './game';
import { FlipClock } from './flip-clock';

import { period } from '../../shared/game';
export function useDraw() {
  const { drawStart, offset } = useGame();
  const [clock, setNow] = useState(Date.now);
  const now = clock + offset;
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const round = drawStart ? Math.max(0, Math.floor((now - drawStart) / period)) : 0;
  const start = drawStart + round * period;
  const remaining = Math.max(0, Math.ceil((start + period - now) / 1000));
  const timer = drawStart
    ? [Math.floor(remaining / 3600), Math.floor(remaining / 60) % 60, remaining % 60]
        .map((n) => String(n).padStart(2, '0'))
        .join(':')
    : '48:00:00';
  return { start, round, timer };
}

export function GoldenTicket({ size = 68 }: { size?: number }) {
  return (
    <Svg width={size} height={size * 0.8} viewBox="0 0 100 80">
      <Path
        d="M4 22L85 5L88 17Q80 27 92 31L96 54L15 73L11 52Q22 43 8 39Z"
        fill="#f3981c"
        stroke="#ffdb65"
        strokeWidth={2}
      />
      <Path
        d="M4 18L85 1L88 13Q80 23 92 27L96 50L15 69L11 48Q22 39 8 35Z"
        fill="#ffdb54"
        stroke="#fff0a0"
        strokeWidth={2}
      />
      <Path d="M65 7L76 55" stroke="#c78019" strokeWidth={3} strokeDasharray="5 4" />
      <Path d="M38 20L46 30L59 29L51 40L56 52L43 48L33 56L34 43L23 36L36 32Z" fill="#12367c" />
    </Svg>
  );
}

export function DrawBanner() {
  const { timer } = useDraw();
  const narrow = useWindowDimensions().width < 370;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.navigate('/play')}
      style={({ pressed }) => [styles.wrap, pressed && { opacity: 0.8 }]}
    >
      <LinearGradient
        colors={['#185bcb', '#133978', '#0a224a']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0.75 }}
        style={[styles.banner, narrow && { paddingHorizontal: 8, gap: 6 }]}
      >
        <View style={[styles.stack, narrow && { width: 42 }]}>
          <View
            style={{
              position: 'absolute',
              transform: [{ rotate: '-18deg' }, { translateX: -5 }, { translateY: -4 }],
              opacity: 0.45,
            }}
          >
            <GoldenTicket size={narrow ? 36 : 50} />
          </View>
          <GoldenTicket size={narrow ? 40 : 54} />
          <Text style={{ position: 'absolute', right: 0, top: 1, color: 'white' }}>✦</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.kicker}>LOTTERY</Text>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[styles.title, narrow && { fontSize: 12 }]}
          >
            Random draw
          </Text>
        </View>
        <View style={styles.clock}>
          <Text style={styles.small}>Draws in</Text>
          <FlipClock timer={timer} />
        </View>
        <Svg width={10} height={16}>
          <Path
            d="M2 2l6 6-6 6"
            fill="none"
            stroke="#cbebff"
            strokeWidth={2}
            strokeLinecap="round"
          />
        </Svg>
      </LinearGradient>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  wrap: { marginHorizontal: 16, marginTop: 16, marginBottom: 4 },
  banner: {
    borderWidth: 1,
    borderColor: '#589cff66',
    borderTopColor: '#86caff99',
    borderRadius: 22,
    height: 77,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    overflow: 'hidden',
  },
  stack: { width: 58, height: 60, alignItems: 'center', justifyContent: 'center' },
  kicker: {
    fontSize: 10,
    letterSpacing: 1.8,
    color: '#b8dcff',
    fontWeight: '800',
    marginBottom: 4,
  },
  title: { fontSize: 14, fontWeight: '900', color: 'white' },
  clock: {
    alignItems: 'center',
    gap: 4,
  },
  small: { color: '#ffe18a', fontSize: 10, fontWeight: '800' },
});
