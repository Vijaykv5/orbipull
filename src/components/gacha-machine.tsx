import { MachineView } from './machine-view';
import { useGame } from './game';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing, StyleSheet, View } from 'react-native';
import { RewardCapsule } from './reward-capsule';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { AppText as Text } from './app-text';
import { CloseButton, RollButton } from './roll-button';
import { plannedTiers } from '@/data/distribution';
import type { RollResult } from '@/hooks/use-paid-draws';

export function GachaMachine({ height, onRoll }: {
  height: number;
  onRoll: () => Promise<RollResult | undefined>;
}) {
  const [phase, setPhase] = useState<'idle' | 'saving' | 'rolling' | 'result'>('idle');
  const [reward, setReward] = useState<RollResult>();
  const [time] = useState(() => new Animated.Value(0));
  const [zoom] = useState(() => new Animated.Value(0));
  const [zoomed, setZoomed] = useState(false);
  const [waiting] = useState(() => new Animated.Value(0));
  const [active, setActive] = useState(AppState.currentState === 'active');
  const { soundRoll, wallet, rollStatus, rollMotion, lastRollResult } = useGame();
  const playSound = useRef(soundRoll);
  useEffect(() => { playSound.current = soundRoll; }, [soundRoll]);
  // A mounted machine must not replay a result left over from an earlier connection.
  const revealed = useRef(lastRollResult ? lastRollResult.ticket + ':' + lastRollResult.revealId : '');
  const reduced = useReducedMotion();
  const size = Math.min(height * 0.6, 270);
  const processing = phase === 'saving' || (!!rollStatus && phase === 'idle');
  const showing = phase === 'rolling' || phase === 'result';
  const fast = rollMotion === 'submitted' || rollMotion === 'settling' || rollMotion === 'verifying';
  const color = plannedTiers[reward?.tier ?? 0].color;
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => setActive(state === 'active'));
    return () => listener.remove();
  }, []);
  useEffect(() => () => time.stopAnimation(), [time]);
  // Keep visibility on the same native animation channel when returning from a reveal.
  useEffect(() => {
    if (phase === 'idle') time.setValue(0);
  }, [phase, time]);
  useEffect(() => {
    waiting.setValue(0);
    if (!processing || reduced || !active) return;
    const animation = Animated.loop(Animated.timing(waiting, {
      toValue: 1, duration: fast ? 340 : 1200, easing: Easing.linear, useNativeDriver: true, isInteraction: false,
    }));
    animation.start();
    return () => animation.stop();
  }, [processing, reduced, active, waiting, fast]);

  useEffect(() => {
    let cancelled = false;
    const animation = Animated.timing(zoom, {
      toValue: processing || phase === 'rolling' ? 1 : 0, duration: reduced ? 0 : processing ? 480 : 320,
      easing: Easing.out(Easing.cubic), useNativeDriver: true,
    });
    animation.start(({ finished }) => { if (finished && !cancelled) setZoomed(processing); });
    return () => { cancelled = true; animation.stop(); };
  }, [processing, phase, reduced, zoom]);

  function resetPresentation() {
    time.stopAnimation();
    time.setValue(0);
    zoom.stopAnimation();
    zoom.setValue(0);
    waiting.stopAnimation();
    waiting.setValue(0);
    setZoomed(false);
  }
  function closeResult() {
    resetPresentation();
    setReward(undefined);
    setPhase('idle');
  }

  async function roll() {
    if (!wallet.address || processing || phase === 'rolling') return;
    resetPresentation();
    setReward(undefined);
    setPhase('saving');
    const next = await onRoll();
    if (next === undefined) setPhase('idle');
  }
  useEffect(() => {
    if (!lastRollResult) return;
    const key = lastRollResult.ticket + ':' + lastRollResult.revealId;
    if (revealed.current === key) return;
    const timer = setTimeout(() => {
      revealed.current = key;
      setReward(lastRollResult);
      setPhase('rolling');
      time.setValue(0);
      playSound.current();
      void Haptics.selectionAsync().catch(() => {});
      Animated.timing(time, {
        toValue: 1, duration: reduced ? 0 : 2400, easing: Easing.linear, useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) return;
        setPhase('result');
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [lastRollResult, reduced, time]);
  const track = (inputRange: number[], outputRange: number[]) =>
    time.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  return (
    <>
      <View style={{ height, width: '100%', alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={{ width: '100%', opacity: track([0, 0.4, 0.78, 1], [1, 1, 0, 0]), transform: [
          { scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1, 1.16] }) },
          { rotate: waiting.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: ['0deg', '-1.5deg', '0deg', '1.5deg', '0deg'] }) },
          { translateY: waiting.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -4, 0] }) },
        ] }}>
          <MachineView height={height} locked={phase !== 'idle' || processing} processing={processing && zoomed} dispensing={phase === 'rolling'} intensity={fast ? 3.4 : 1} />
        </Animated.View>
        {showing && reward && (
          <Animated.View style={[StyleSheet.absoluteFill, styles.center, { opacity: track([0, 0.12], [0, 1]) }]}>
            <View pointerEvents="none" style={[styles.outletBurst, { top: height * 0.87 }]}>
              <Animated.View style={[styles.flash, {
                opacity: track([0.18, 0.23, 0.32, 0.42], [0, 0.65, 0.2, 0]),
                transform: [{ scale: track([0.18, 0.42], [0.15, 1.3]) }],
              }]} />
              {Array.from({ length: 12 }, (_, i) => (
                <Animated.View key={i} style={[styles.spark, {
                  backgroundColor: i % 3 === 0 ? '#fff' : color,
                  opacity: track([0.18, 0.26, 0.45], [0, 1, 0]),
                  transform: [{ rotate: `${i * 30}deg` },
                    { translateY: track([0.18, 0.45], [10, size * 0.3]) }],
                }]} />
              ))}
            </View>
            <Animated.View style={{ position: 'absolute', left: '50%', top: '50%',
              marginLeft: -size / 2, marginTop: -size * 73 / 160, width: size, height: size,
              opacity: track([0, 0.18, 0.24], [0, 0, 1]), transform: [
                { translateX: track([0, 0.18, 0.3, 0.45, 0.65, 0.78, 1], [0, 0, height * 0.1, height * 0.08, height * 0.03, 0, 0]) },
                { translateY: track([0, 0.18, 0.3, 0.45, 0.65, 0.78, 0.9, 1], [height * 0.37, height * 0.37, height * 0.4, height * 0.25, height * 0.03, -8, 3, 0]) },
                { scale: track([0, 0.18, 0.3, 0.45, 0.65, 0.78, 0.9, 1], [0.16, 0.2, 0.28, 0.5, 0.9, 1.04, 0.99, 1]) },
                { rotate: time.interpolate({ inputRange: [0, 0.18, 0.45, 0.65, 0.78, 0.9, 1], outputRange: ['-300deg', '-300deg', '-100deg', '15deg', '-4deg', '1deg', '0deg'], extrapolate: 'clamp' }) },
              ] }}>
              <RewardCapsule tier={reward.tier} size={size} />
            </Animated.View>
            <Animated.View style={[styles.details, { top: '50%', marginTop: size * 0.35, opacity: track([0.82, 1], [0, 1]),
              transform: [{ translateY: track([0.82, 1], [8, 0]) }] }]}>
              <Text accessibilityLiveRegion="polite" style={styles.name}>{plannedTiers[reward.tier].name}</Text>
              <View style={styles.receipt}>
                <View style={[styles.dot, { backgroundColor: color }]} />
                <Text style={styles.amount}>{reward.returnLabel}</Text>
              </View>
              <Text style={styles.return}>Returned to your wallet</Text>
            </Animated.View>
          </Animated.View>
        )}
      </View>
      <View style={styles.footer}>
        {((phase === 'idle' && !processing) || phase === 'result') && (
          <View style={styles.row}>
            {phase === 'result' && <CloseButton onPress={closeResult} />}
            <RollButton again={phase === 'result'} onRoll={roll} />
          </View>
        )}
      </View>
    </>
  );
}
const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  outletBurst: { position: 'absolute', left: '50%', width: 0, height: 0, alignItems: 'center', justifyContent: 'center' },
  flash: { position: 'absolute', width: 100, height: 100, borderRadius: 50, backgroundColor: '#e6f7ff' },
  spark: { position: 'absolute', width: 3, height: 17, borderRadius: 2 },
  details: { position: 'absolute', alignItems: 'center', gap: 6 },
  name: { fontWeight: '900', color: 'white', fontSize: 24, letterSpacing: -0.8 },
  receipt: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 18, borderWidth: 1, borderColor: '#99d6ff35', backgroundColor: '#0e2447', paddingHorizontal: 18, paddingVertical: 7 },
  dot: { height: 6, width: 6, borderRadius: 3 },
  amount: { color: '#fff', fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
  return: { color: '#adbfdb', fontSize: 12 },
  footer: { width: '100%', height: 116, alignItems: 'center', justifyContent: 'flex-end' },
  row: { flexDirection: 'row', width: '100%', alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 22, gap: 12 },
});
