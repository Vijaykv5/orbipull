import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { AppText as Text } from './app-text';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { fontFamilies } from '@/theme';

function FlipUnit({ value, label }: { value: string; label: string }) {
  const [previous, setPrevious] = useState(value);
  const [progress] = useState(() => new Animated.Value(1));
  const reduced = useReducedMotion();

  useEffect(() => {
    if (previous === value) return;
    if (reduced) {
      progress.setValue(1);
      const frame = requestAnimationFrame(() => setPrevious(value));
      return () => cancelAnimationFrame(frame);
    }
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 520,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished) setPrevious(value);
    });
    return () => animation.stop();
  }, [value, previous, reduced, progress]);

  const upper = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['0deg', '-90deg', '-90deg'],
  });
  const lower = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['90deg', '90deg', '0deg'],
  });
  const upperOpacity = progress.interpolate({
    inputRange: [0, 0.49, 0.5, 1],
    outputRange: [1, 1, 0, 0],
  });
  const lowerOpacity = progress.interpolate({
    inputRange: [0, 0.49, 0.5, 1],
    outputRange: [0, 0, 1, 1],
  });

  return (
    <View accessibilityLabel={value + ' ' + label} style={styles.unit}>
      <View style={styles.card}>
        <View style={[styles.half, styles.top]}>
          <Text style={[styles.digit, styles.topDigit]}>{value}</Text>
        </View>
        <View style={[styles.half, styles.bottom]}>
          <Text style={[styles.digit, styles.bottomDigit]}>{value}</Text>
        </View>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.half,
            styles.flipTop,
            { opacity: upperOpacity, transform: [{ perspective: 500 }, { rotateX: upper }] },
          ]}
        >
          <Text style={[styles.digit, styles.topDigit]}>{previous}</Text>
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.half,
            styles.flipBottom,
            { opacity: lowerOpacity, transform: [{ perspective: 500 }, { rotateX: lower }] },
          ]}
        >
          <Text style={[styles.digit, styles.bottomDigit]}>{value}</Text>
        </Animated.View>
      </View>
    </View>
  );
}

export function FlipClock({ timer }: { timer: string }) {
  const [hours = '--', minutes = '--', seconds = '--'] = timer.split(':');
  return (
    <View style={styles.clock} accessibilityLabel={'Next draw in ' + timer}>
      <FlipUnit value={hours} label="HRS" />
      <FlipUnit value={minutes} label="MIN" />
      <FlipUnit value={seconds} label="SEC" />
    </View>
  );
}

const styles = StyleSheet.create({
  clock: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  unit: { alignItems: 'center' },
  card: {
    width: 26,
    height: 25,
    borderRadius: 5,
    overflow: 'hidden',
    backgroundColor: '#ffd45a',
  },
  half: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 12.5,
    overflow: 'hidden',
    alignItems: 'center',
  },
  top: { top: 0, backgroundColor: '#ffd45a' },
  bottom: { bottom: 0, backgroundColor: '#ffd45a' },
  flipTop: { top: 0, backgroundColor: '#ffd45a' },
  flipBottom: { bottom: 0, backgroundColor: '#ffd45a' },
  digit: {
    fontFamily: fontFamilies.display,
    fontSize: 13,
    lineHeight: 25,
    fontWeight: '900',
    color: '#172044',
    textAlign: 'center',
    minWidth: 25,
    fontVariant: ['tabular-nums'],
  },
  topDigit: { marginTop: 0 },
  bottomDigit: { marginTop: -12.5 },
});
