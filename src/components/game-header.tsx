import { WalletBalances } from '@/components/wallet-balances';
import { AppText as Text } from '@/components/app-text';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useGame } from '@/components/game';
import { BrandMark } from '@/components/brand-mark';
import { fontFamilies } from '@/theme';

export function GameHeader() {
  const { muted, toggleMusic, wallet } = useGame();
  return (
    <View style={styles.controls}>
      <BrandMark />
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
      <View style={styles.walletSlot}>
        {wallet.address ? (
          <WalletBalances open={() => router.navigate('/profile')} />
        ) : (
          <Pressable
            accessibilityRole="button"
            disabled={wallet.connecting}
            style={styles.chip}
            onPress={wallet.connect}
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
              {wallet.connecting ? 'Connecting…' : 'Connect wallet'}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  controls: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 9,
    paddingHorizontal: 18,
    paddingTop: 10,
    alignItems: 'flex-start',
  },
  walletSlot: { width: 167, maxWidth: '78%', height: 76, flexShrink: 1 },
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
    fontWeight: '600',
    fontSize: 12,
    color: '#eaf7ff',
    flexShrink: 1,
  },
});
