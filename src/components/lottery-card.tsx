import { AppText as Text } from '@/components/app-text';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { Countdown } from '@/components/countdown';
import { fontFamilies, lotteryTheme } from '@/theme';
import { formatWholeTokenAmount } from '@/utils/format-token-amount';

const PRIZE_POOL = 125_000;
const HERO_IMAGE = require('@/assets/images/seeker-skr-hero.png');

type LotteryCardProps = {
  reduceMotion: boolean;
};

export function LotteryCard({ reduceMotion }: LotteryCardProps) {
  const prize = useMemo(() => formatWholeTokenAmount(PRIZE_POOL), []);

  const handlePlay = useCallback(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    router.push('/play');
  }, []);

  return (
    <LinearGradient
      colors={lotteryTheme.cardGradient}
      end={{ x: 0.25, y: 1 }}
      locations={[0, 0.58, 1]}
      start={{ x: 0.82, y: 0 }}
      style={styles.card}>
      <Image
        accessibilityLabel="Seeker device surrounded by SKR tokens"
        resizeMode="contain"
        source={HERO_IMAGE}
        style={styles.heroImage}
      />

      <Text style={styles.lotteryName}>LottOwner</Text>

      <View accessible accessibilityLabel={prize.accessibilityLabel} style={styles.prizeRow}>
        <Text adjustsFontSizeToFit numberOfLines={1} style={styles.prizeAmount}>
          {prize.display}
        </Text>
        <Text style={styles.prizeSymbol}>SKR</Text>
      </View>

      <Countdown />

      <Pressable
        accessibilityHint="Opens the dummy lottery entry screen"
        accessibilityLabel="Play now"
        accessibilityRole="button"
        android_ripple={{ color: lotteryTheme.buttonRipple, foreground: true }}
        hitSlop={4}
        onPress={handlePlay}
        style={({ pressed }) => [
          styles.playButton,
          pressed && styles.playButtonPressed,
          pressed && !reduceMotion && styles.playButtonScaled,
        ]}>
        <Text style={styles.playButtonText}>Play Now</Text>
      </Pressable>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 278,
    height: 443,
    overflow: 'hidden',
    borderRadius: 29,
  },
  heroImage: {
    position: 'absolute',
    top: -6,
    left: 38,
    width: 202,
    height: 204,
  },
  lotteryName: {
    position: 'absolute',
    top: 187,
    left: 20,
    right: 20,
    color: lotteryTheme.cardText,
    fontFamily: fontFamilies.body,
    fontSize: 23,
    fontWeight: '500',
    lineHeight: 28,
    textAlign: 'center',
  },
  prizeRow: {
    position: 'absolute',
    top: 218,
    left: 12,
    right: 12,
    height: 34,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 6,
  },
  prizeAmount: {
    maxWidth: 200,
    color: lotteryTheme.cardText,
    fontFamily: fontFamilies.display,
    fontSize: 27,
    fontWeight: '700',
    letterSpacing: -0.7,
    lineHeight: 32,
    fontVariant: ['tabular-nums'],
  },
  prizeSymbol: {
    color: lotteryTheme.cardText,
    fontFamily: fontFamilies.body,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 18,
  },
  playButton: {
    position: 'absolute',
    top: 375,
    left: 62,
    width: 154,
    minHeight: 48,
    overflow: 'hidden',
    borderRadius: 15,
    backgroundColor: lotteryTheme.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButtonPressed: {
    opacity: 0.88,
  },
  playButtonScaled: {
    transform: [{ scale: 0.97 }],
  },
  playButtonText: {
    color: lotteryTheme.buttonText,
    fontFamily: fontFamilies.display,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.25,
    lineHeight: 22,
  },
});
