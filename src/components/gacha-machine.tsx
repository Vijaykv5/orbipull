import { prizes } from '../../shared/game';
import { MachineView } from './machine-view';
import { useGame } from './game';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Image, StyleSheet, View } from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { AppText as Text } from './app-text';
import { CloseButton, RollButton } from './roll-button';
import { plannedTiers } from '@/data/distribution';
import type { RollResult } from '@/hooks/use-paid-draws';
import { ReturnsInfo } from './returns-info';

const machine = require('@/assets/images/gacha.png');
const capsules = [
  {
    x: 642,
    y: 443,
    radius: 81,
    ...prizes[0],
    light: '#49e4ff',
    dark: '#1240d4',
  },
  {
    x: 355,
    y: 561,
    radius: 78,
    ...prizes[1],
    light: '#ffffff',
    dark: '#62a7eb',
  },
  {
    x: 534,
    y: 581,
    radius: 82,
    ...prizes[2],
    light: '#b7caff',
    dark: '#504dd6',
  },
  { x: 642, y: 443, radius: 81, light: '#ffe18a', dark: '#b56b14', ...prizes[0] },
].map((capsule, index) => ({ ...capsule, prize: plannedTiers[index].name }));

function Jewel({ index, size }: { index: number; size: number }) {
  const { light, dark } = capsules[index];
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Defs>
        <LinearGradient id="gem" x2="0" y2="1">
          <Stop stopColor={light} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
      </Defs>
      <Path d="M5 46L29 17H91L115 46L60 108Z" fill="url(#gem)" stroke="white" strokeWidth={2} />
      <Path d="M5 46L38 45L29 17ZM115 46L82 45L60 108Z" fill={dark} />
      <Path d="M29 17L38 45L60 17L82 45L91 17Z" fill="white" opacity={0.85} />
      <Path d="M38 45L60 108L82 45Z" fill={light} opacity={0.8} />
      <Path
        d="M5 46L115 46M29 17L38 45L60 108L82 45L91 17"
        fill="none"
        stroke="white"
        opacity={0.75}
      />
      <Path d="M90 0Q91 22 110 23Q91 25 90 44Q88 25 70 23Q88 22 90 0" fill="white" />
    </Svg>
  );
}

export function GachaMachine({
  height,
  onRoll,
}: {
  height: number;
  onRoll: () => Promise<RollResult | undefined>;
}) {
  const [phase, setPhase] = useState<'idle' | 'saving' | 'rolling' | 'result'>('idle');
  const [index, setIndex] = useState(0);
  const [returnLabel, setReturnLabel] = useState('');
  const [time] = useState(() => new Animated.Value(0));
  const { soundRoll, wallet, rollStatus, lastRollResult } = useGame();
  const revealed = useRef('');
  const reduced = useReducedMotion();
  const capsule = capsules[index];
  const size = height * 0.46;
  const scale = size / (2 * capsule.radius);
  const result = phase === 'result';
  useEffect(() => () => time.stopAnimation(), [time]);

  async function roll() {
    if (!wallet.address || phase === 'rolling' || phase === 'saving') return;
    setPhase('saving');
    const next = await onRoll();
    if (next === undefined) {
      setPhase('idle');
      return;
    }
  }
  useEffect(() => {
    if (!lastRollResult) return;
    const revealKey = lastRollResult.ticket + ':' + lastRollResult.revealId;
    if (revealed.current === revealKey) return;
    const timer = setTimeout(() => {
      revealed.current = revealKey;
      setIndex(lastRollResult.tier);
      setReturnLabel(lastRollResult.returnLabel);
      setPhase('rolling');
      time.setValue(0);
      soundRoll();
      void Haptics.selectionAsync().catch(() => {});
      Animated.timing(time, {
        toValue: 1,
        duration: reduced ? 0 : 1850,
        easing: Easing.linear,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) return;

        setPhase('result');
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [lastRollResult, reduced, soundRoll, time]);
  const track = (inputRange: number[], outputRange: number[]) =>
    time.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  return (
    <>
      <View style={{ height, width: '100%', justifyContent: 'center', alignItems: 'center' }}>
        <MachineView height={height} locked={phase !== 'idle'} />
        {(phase === 'rolling' || result) && (
          <Animated.View
            style={[StyleSheet.absoluteFill, styles.center, { opacity: track([0, 0.27], [0, 1]) }]}
          >
            <View
              style={[StyleSheet.absoluteFill, { backgroundColor: '#061532e8', borderRadius: 52 }]}
            />
            <Animated.View
              style={{
                width: size,
                height: size,
                opacity: track([0.59, 0.8], [1, 0]),
                transform: [
                  {
                    translateY: track(
                      [0, 0.14, 0.38, 0.48, 0.55],
                      [height * 0.33, height * 0.37, -height * 0.07, 0, -height * 0.025],
                    ),
                  },
                  { scale: track([0, 0.14, 0.42, 0.55], [0.18, 0.39, 1.08, 1]) },
                  {
                    rotate: time.interpolate({
                      inputRange: [0, 0.43, 0.52, 0.57, 1],
                      outputRange: ['-260deg', '18deg', '-6deg', '0deg', '0deg'],
                    }),
                  },
                ],
              }}
            >
              {[0, 1].map((half) => (
                <Animated.View
                  key={half}
                  style={{
                    width: size,
                    height: size / 2,
                    overflow: 'hidden',
                    transform: [
                      { translateY: track([0.57, 0.8], [0, (half ? 1 : -1) * size * 0.55]) },
                    ],
                  }}
                >
                  <View
                    style={{
                      width: size,
                      height: size,
                      borderRadius: size / 2,
                      overflow: 'hidden',
                      top: (-half * size) / 2,
                    }}
                  >
                    <Image
                      source={machine}
                      fadeDuration={0}
                      style={{
                        width: 968 * scale,
                        height: 1625 * scale,
                        left: -(capsule.x - capsule.radius) * scale,
                        top: -(capsule.y - capsule.radius) * scale,
                      }}
                    />
                  </View>
                </Animated.View>
              ))}
            </Animated.View>
            <Animated.View
              style={{
                position: 'absolute',
                width: size * 1.4,
                height: size * 1.4,
                borderRadius: size,
                backgroundColor: capsule.light,
                opacity: track([0.5, 0.57, 0.63, 0.76, 1], [0, 0.22, 0.86, 0.15, 0.08]),
                transform: [{ scale: track([0.5, 0.59, 0.78, 1], [0.05, 0.38, 1.2, 1]) }],
              }}
            />
            {[0, 1].map((i) => (
              <Animated.View
                key={i}
                style={{
                  position: 'absolute',
                  width: size,
                  height: size,
                  borderRadius: size,
                  borderWidth: 2,
                  borderColor: capsule.light,
                  opacity: track([0.56 + i * 0.05, 0.62 + i * 0.05, 0.83 + i * 0.05], [0, 0.95, 0]),
                  transform: [{ scale: track([0.56 + i * 0.05, 0.83 + i * 0.05], [0.2, 1.85]) }],
                }}
              />
            ))}
            {Array.from({ length: 22 }, (_, i) => (
              <Animated.View
                key={i}
                style={{
                  position: 'absolute',
                  width: i % 3 === 0 ? 6 : 3,
                  height: i % 2 ? 7 : 23,
                  borderRadius: 4,
                  backgroundColor: i % 3 === 0 ? '#fff' : capsule.light,
                  opacity: track([0.57, 0.64, 0.92], [0, 1, 0]),
                  transform: [
                    { rotate: (i * 360) / 22 + 'deg' },
                    { translateY: track([0.57, 0.92], [0, size * (0.71 + (i % 4) * 0.076)]) },
                  ],
                }}
              />
            ))}
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                styles.center,
                {
                  opacity: track([0.57, 0.67], [0, 1]),
                  transform: [{ scale: track([0.57, 0.76, 0.86, 1], [0.1, 1.16, 0.96, 1]) }],
                },
              ]}
            >
              <Text style={styles.caption}>YOU GOT</Text>
              <Animated.View
                style={{
                  transform: [
                    {
                      rotate: time.interpolate({
                        inputRange: [0, 0.57, 0.76, 0.9, 1],
                        outputRange: ['-44deg', '-44deg', '12deg', '-4deg', '0deg'],
                      }),
                    },
                    { translateY: track([0.57, 0.76, 0.9, 1], [25, -9, 3, 0]) },
                  ],
                }}
              >
                <Jewel index={index} size={size} />
              </Animated.View>
              <Text accessibilityLiveRegion="polite" style={styles.name}>
                {capsule.prize}
              </Text>
              <Text style={styles.return}>{returnLabel} returned</Text>
            </Animated.View>
          </Animated.View>
        )}
      </View>
      <View style={{ width: '100%', height: 116, alignItems: 'center', justifyContent: 'flex-end', gap: 12 }}>
        <ReturnsInfo />
        {phase === 'saving' && (
          <View style={{ alignItems: 'center', gap: 8 }}>
            <ActivityIndicator size="small" color="#a2daff" />
            <Text accessibilityLiveRegion="polite" style={styles.progress}>{rollStatus || 'Checking your roll…'}</Text>
          </View>
        )}
        {(phase === 'idle' || result) && (
          <>
            <View style={styles.row}>
              {result && <CloseButton onPress={() => setPhase('idle')} />}
              <RollButton again={result} onRoll={roll} />
            </View>
          </>
        )}
      </View>
    </>
  );
}
const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  row: {
    flexDirection: 'row',
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    gap: 4,
  },
  caption: { color: '#a2daff', fontSize: 13, letterSpacing: 3, fontWeight: '800' },
  name: { fontWeight: '900', color: 'white', fontSize: 23 },
  return: { color: '#d4e9ff', fontSize: 14, marginTop: 5, fontWeight: '700' },
  progress: { color: '#a2daff', fontSize: 13, textAlign: 'center', paddingHorizontal: 12 },
});
