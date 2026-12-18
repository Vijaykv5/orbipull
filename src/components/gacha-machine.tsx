import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet } from 'react-native';

import { useReducedMotion } from '@/hooks/use-reduced-motion';

const machine = require('@/assets/images/gacha.png');
const WIDTH = 968;
const HEIGHT = 1625;

// Sample the matching surfaces directly from the machine so the seams line up at rest.
const capsules = [
  { x: 642, y: 443, radius: 81 },
  { x: 355, y: 561, radius: 78 },
  { x: 534, y: 581, radius: 82 },
];

export function GachaMachine({
  height,
  onRoll,
  renderButton,
}: {
  height: number;
  onRoll: (color: string) => void;
  renderButton: (roll: () => void, rolling: boolean) => React.ReactNode;
}) {
  const [rolling, setRolling] = useState(false);
  const s = height / HEIGHT;
  const reduced = useReducedMotion();
  const [time] = useState(() => new Animated.Value(0));
  const [capsule, setCapsule] = useState(capsules[0]);
  const [dispensed, setDispensed] = useState(false);

  useEffect(() => () => time.stopAnimation(), [time]);

  function dispense() {
    if (rolling) return;
    setDispensed(false);
    time.setValue(0);
    setRolling(true);
    const index = Math.floor(Math.random() * capsules.length);
    setCapsule(capsules[index]);
    void Haptics.selectionAsync().catch(() => {});
    Animated.timing(time, {
      toValue: 1,
      duration: reduced ? 0 : 1100,
      easing: Easing.linear,
      useNativeDriver: true,
    }).start(({ finished }) => {
      setRolling(false);
      if (finished) {
        onRoll(['Sky blue', 'Pearl', 'Silver'][index]);
        setDispensed(true);
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
    });
  }

  const track = (inputRange: number[], outputRange: number[]) =>
    time.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  const surface = (x: number, y: number, scale = s) => ({
    width: WIDTH * scale,
    height: HEIGHT * scale,
    left: -x * scale,
    top: -y * scale,
  });
  const roll = [0, 0.16, 0.32, 0.56, 0.72, 0.84, 1];
  const size = 580 * s;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={dispensed ? 'Capsule dispensed. Roll again' : 'Dispense a capsule'}
        accessibilityLiveRegion="polite"
        onPress={dispense}
        style={{ width: WIDTH * s, height }}
      >
        <Image source={machine} fadeDuration={0} style={surface(0, 0)} />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.clip,
            {
              left: (WIDTH * s - size) / 2,
              top: (height - size) / 2,
              width: size,
              height: size,
              borderRadius: size / 2,
              opacity: track([0, 0.12], [0, 1]),
              transform: [
                {
                  translateY: track(
                    roll,
                    [530, 610, 525, 65, -48, 12, 0].map((y) => y * s),
                  ),
                },
                { scale: track(roll, [0.18, 0.38, 0.55, 1, 1.12, 1.01, 1.04]) },
                {
                  rotate: time.interpolate({
                    inputRange: roll,
                    outputRange: [
                      '0deg',
                      '-48deg',
                      '-80deg',
                      '-192deg',
                      '-214deg',
                      '-205deg',
                      '-208deg',
                    ],
                  }),
                },
              ],
            },
          ]}
        >
          <Image
            source={machine}
            fadeDuration={0}
            style={surface(
              capsule.x - capsule.radius,
              capsule.y - capsule.radius,
              size / (2 * capsule.radius),
            )}
          />
        </Animated.View>
      </Pressable>
      {renderButton(dispense, rolling)}
    </>
  );
}

const styles = StyleSheet.create({
  clip: { position: 'absolute', overflow: 'hidden' },
});
