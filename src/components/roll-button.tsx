import { useGame } from './game';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Animated, AppState, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { AppText as Text } from './app-text';
import { ReturnsInfo } from './returns-info';

const Outline = Animated.createAnimatedComponent(Rect);
const holdSeconds = 1.2;

export function RollButton({ again, onRoll }: { again: boolean; onRoll: () => void }) {
  return (
    <View style={again ? { width: 76 } : { paddingTop: 29, width: '78%', maxWidth: 322 }}>
      {!again && <ReturnsInfo />}
      <RollButtonControl again={again} onRoll={onRoll} />
    </View>
  );
}

function RollButtonControl({ again, onRoll }: { again: boolean; onRoll: () => void }) {
  const { wallet, hasPendingRoll, rollDisabled } = useGame();
  const [fill] = useState(() => new Animated.Value(0));
  const [width, setWidth] = useState(0);
  const [holding, setHolding] = useState(false);
  const active = useRef(false);
  const perimeter = 2 * (width - 68) + Math.PI * 64;
  useFocusEffect(
    useCallback(() => {
      const sub = AppState.addEventListener('change', (state) => {
        if (state !== 'active') {
          active.current = false;
          fill.setValue(0);
          setHolding(false);
        }
      });
      return () => {
        sub.remove();
        active.current = false;
        fill.setValue(0);
        setHolding(false);
      };
    }, [fill]),
  );
  function begin() {
    active.current = true;
    setHolding(true);
    fill.setValue(0);
    Animated.timing(fill, {
      toValue: 1,
      duration: holdSeconds * 1000,
      easing: Easing.linear,
      useNativeDriver: false,
    }).start();
  }
  function cancel() {
    active.current = false;
    fill.setValue(0);
    setHolding(false);
  }
  if (!wallet.address) {
    return (
      <Pressable
        accessibilityRole="button"
        disabled={wallet.connecting}
        onPress={wallet.connect}
        style={[styles.border, { width: '100%' }]}
      >
        <LinearGradient colors={['#7bdfff', '#208bff', '#125ef4', '#103fbb']} style={styles.face}>
          <View style={styles.glint} />
          <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.label, { fontSize: 17 }]}>
            {wallet.connecting ? 'Connecting…' : 'Connect to roll'}
          </Text>
        </LinearGradient>
      </Pressable>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      disabled={!!rollDisabled && !hasPendingRoll}
      accessibilityLabel={!hasPendingRoll && rollDisabled ? rollDisabled : again ? 'Roll again, 1 USDC' : 'Roll, 1 USDC'}
      accessibilityHint={hasPendingRoll ? 'Continues your saved roll. A payment already submitted will not be charged again.' : `Hold for ${holdSeconds} seconds, then approve payment of 1 USDC plus SOL fees in your wallet.`}
      onPress={hasPendingRoll ? onRoll : undefined}
      onPressIn={hasPendingRoll ? undefined : begin}
      {...(Platform.OS === 'web' ? { delayPressIn: 0 } : {})}
      delayLongPress={holdSeconds * 1000}
      onLongPress={() => {
        if (hasPendingRoll) return;
        if (!active.current) return;
        active.current = false;
        onRoll();
      }}
      onPressOut={cancel}
      onTouchCancel={cancel}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[
        styles.border,
        { width: '100%' },
        holding && styles.lit,
      ]}
    >
      <LinearGradient
        colors={['#7bdfff', '#208bff', '#125ef4', '#103fbb']}
        locations={[0, 0.34, 0.75, 1]}
        style={styles.face}
      >
        <View style={styles.glint} />
        {again ? (
          <Svg width={26} height={26} viewBox="0 0 24 24" accessible={false}>
            <Path d="M20 7v5h-5M19.4 12a7.5 7.5 0 1 0-2 5.3M20 12l-3-3" fill="none" stroke="white" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        ) : (
          <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.label, { fontSize: 16 }]}>
            {holding ? 'KEEP HOLDING' : !hasPendingRoll && rollDisabled ? rollDisabled : 'ROLL · 1 USDC'}
          </Text>
        )}
      </LinearGradient>
      {width > 68 && (
        <Svg pointerEvents="none" width={width} height={68} style={StyleSheet.absoluteFill}>
          <Outline
            x={2}
            y={2}
            width={width - 4}
            height={64}
            rx={32}
            stroke="#bfffff"
            strokeWidth={3}
            fill="none"
            strokeDasharray={[perimeter, perimeter]}
            strokeDashoffset={fill.interpolate({ inputRange: [0, 1], outputRange: [perimeter, 0] })}
          />
        </Svg>
      )}
    </Pressable>
  );
}

export function CloseButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.border, { flex: 1 }]}>
      <LinearGradient
        colors={['#ffffff', '#eef8ff', '#b4d8ff']}
        style={[styles.face, { borderBottomColor: '#7b9fd1' }]}
      >
        <View style={styles.glint} />
        <Text style={{ color: '#0a295e', fontWeight: '900', fontSize: 15 }}>Close</Text>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  border: {
    height: 68,
    borderRadius: 34,
    padding: 5,
    backgroundColor: '#4e96ff22',
    boxShadow: '0 6px 24px #065dd346',
  },
  lit: { boxShadow: '0 0 25px #20baffaa' },
  face: {
    flex: 1,
    borderRadius: 30,
    borderColor: '#a3deff',
    borderWidth: 1,
    borderBottomWidth: 4,
    borderBottomColor: '#082f96',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  label: {
    color: 'white',
    fontWeight: '900',
    textShadowColor: '#1043b9',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 1,
  },
  glint: {
    position: 'absolute',
    top: 2,
    width: '72%',
    height: 3,
    borderRadius: 4,
    backgroundColor: '#ffffff88',
  },
});
