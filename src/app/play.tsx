import { AppText as Text } from '@/components/app-text';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TicketIcon } from '@/components/hicon-nav-icons';
import { fontFamilies, lotteryTheme } from '@/theme';
import { formatWholeTokenAmount } from '@/utils/format-token-amount';

const ENTRY_PRICE = formatWholeTokenAmount(100);

export default function PlayScreen() {
  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <SafeAreaView edges={['top', 'bottom']} style={styles.safeArea}>
        <View style={styles.panel}>
          <View style={styles.ticketIcon}>
            <TicketIcon color={lotteryTheme.button} size={42} />
          </View>

          <Text style={styles.title}>Your Seeker{`\n`}ticket</Text>
          <Text style={styles.description}>
            This is the dummy entry screen. On-chain purchasing comes next.
          </Text>

          <View style={styles.priceCard}>
            <Text style={styles.priceLabel}>Entry price</Text>
            <View
              accessible
              accessibilityLabel={ENTRY_PRICE.accessibilityLabel}
              style={styles.priceRow}>
              <Text style={styles.price}>{ENTRY_PRICE.display}</Text>
              <Text style={styles.symbol}>SKR</Text>
            </View>
          </View>

          <Pressable
            accessibilityLabel="Go back home"
            accessibilityRole="button"
            android_ripple={{ color: lotteryTheme.buttonRipple, foreground: true }}
            onPress={() => router.back()}
            style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}>
            <Text style={styles.backButtonText}>Back Home</Text>
          </Pressable>

          <View pointerEvents="none" style={styles.homeIndicator} />
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: lotteryTheme.screen,
  },
  safeArea: {
    flex: 1,
    backgroundColor: lotteryTheme.screen,
  },
  panel: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: lotteryTheme.screen,
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingTop: 86,
  },
  ticketIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: lotteryTheme.raisedSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    marginTop: 28,
    color: lotteryTheme.cardText,
    fontFamily: fontFamilies.display,
    fontSize: 30,
    fontWeight: '700',
    lineHeight: 32,
    letterSpacing: -0.7,
    textAlign: 'center',
  },
  description: {
    maxWidth: 260,
    marginTop: 16,
    color: lotteryTheme.cardMuted,
    fontFamily: fontFamilies.body,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  priceCard: {
    width: '100%',
    marginTop: 38,
    borderRadius: 24,
    backgroundColor: lotteryTheme.raisedSurface,
    paddingHorizontal: 22,
    paddingVertical: 20,
  },
  priceLabel: {
    color: lotteryTheme.cardMuted,
    fontFamily: fontFamilies.body,
    fontSize: 14,
    lineHeight: 18,
  },
  priceRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  price: {
    color: lotteryTheme.cardText,
    fontFamily: fontFamilies.display,
    fontSize: 32,
    fontWeight: '700',
    lineHeight: 38,
    fontVariant: ['tabular-nums'],
  },
  symbol: {
    color: lotteryTheme.button,
    fontFamily: fontFamilies.body,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  backButton: {
    width: '100%',
    minHeight: 52,
    marginTop: 24,
    overflow: 'hidden',
    borderRadius: 16,
    backgroundColor: lotteryTheme.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.98 }],
  },
  backButtonText: {
    color: lotteryTheme.buttonText,
    fontFamily: fontFamilies.display,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 21,
  },
  homeIndicator: {
    position: 'absolute',
    bottom: 9,
    width: 95,
    height: 4,
    borderRadius: 2,
    backgroundColor: lotteryTheme.cardText,
  },
});
