import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { AppText as Text } from '@/components/app-text';
import { GoldenTicket, useDraw } from '@/components/draw-banner';
import { GameHeader } from '@/components/game-header';
import { useGame } from '@/components/game';
import { lotteryTheme, fontFamilies } from '@/theme';

export default function DrawScreen() {
  const { entries, totalEntries, total, winner, storageError, refreshHistory, wallet } = useGame();
  const { timer, round } = useDraw();
  return (
    <LinearGradient
      colors={['#0a2042', '#050f24', '#0a1f48', lotteryTheme.screen]}
      locations={[0, 0.34, 0.75, 1]}
      style={styles.background}
    >
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
        <GameHeader />
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.heading}>
            <Text style={styles.kicker}>ORBIPULL LOTTERY</Text>
            <Text style={styles.title}>Random draw</Text>
            <Text style={styles.description}>Your tickets enter a new draw every 48 hours.</Text>
          </View>
          <View style={styles.drawArea}>
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 320 320"
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            >
              <Defs>
                <RadialGradient id="glow">
                  <Stop offset="0" stopColor="#337bff" stopOpacity=".65" />
                  <Stop offset="1" stopColor="#0b2a63" stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Circle cx="160" cy="160" r="155" fill="url(#glow)" />
              <Circle
                cx="160"
                cy="160"
                r="118"
                fill="none"
                stroke="#79c9ff"
                strokeOpacity=".35"
                strokeWidth="2"
                strokeDasharray="6 9"
              />
              <Circle cx="160" cy="160" r="102" fill="#0b2c68" stroke="#68b7ff" strokeWidth="3" />
              <Circle
                cx="160"
                cy="160"
                r="88"
                fill="#12489c"
                stroke="#6fd9ff"
                strokeOpacity=".5"
                strokeWidth="1"
              />
            </Svg>
            <View style={styles.ticket}>
              <GoldenTicket size={176} />
            </View>
            <View style={[styles.spark, styles.sparkTop]}>
              <Text style={styles.star}>✦</Text>
            </View>
            <View style={[styles.spark, styles.sparkBottom]}>
              <Text style={styles.star}>✦</Text>
            </View>
          </View>
          <View style={styles.countdown}>
            <Text style={styles.countdownLabel}>ROUND {round + 1} DRAWS IN</Text>
            <Text style={styles.time}>{timer}</Text>
            <Text style={styles.entries}>
              {entries} {entries === 1 ? 'ticket' : 'tickets'} in this round
            </Text>
            <Text style={styles.entries}>{totalEntries} entries across all wallets</Text>
          </View>
          {round > 0 && winner !== undefined && (
            <Text style={styles.result}>
              {winner ? 'Last winning ticket #' + winner : 'No entries in the last round'}
            </Text>
          )}
          {!!storageError && (
            <Pressable onPress={() => void refreshHistory()}>
              <Text style={styles.error}>{storageError}</Text>
            </Pressable>
          )}
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.navigate('/tickets')}
              style={styles.secondary}
            >
              <Text style={styles.secondaryText}>My tickets · {total}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.navigate('/')}
              style={styles.primary}
            >
              <LinearGradient
                colors={['#6cd7ff', '#187afa', '#0c49c0']}
                style={StyleSheet.absoluteFill}
              />
              <Text style={styles.primaryText}>
                {wallet.address ? 'Roll a pack' : 'Connect to roll'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
const styles = StyleSheet.create({
  background: { flex: 1 },
  screen: { flex: 1, width: '100%', maxWidth: 540, alignSelf: 'center' },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 20,
    gap: 12,
  },
  heading: { alignItems: 'center', gap: 5 },
  kicker: {
    fontFamily: fontFamilies.display,
    fontSize: 10,
    letterSpacing: 2,
    color: '#86d7ff',
    fontWeight: '800',
  },
  title: { fontFamily: fontFamilies.display, fontSize: 23, fontWeight: '900', color: '#f7fbff' },
  description: { fontSize: 12, color: '#bcdcff', textAlign: 'center' },
  drawArea: {
    width: '100%',
    height: 260,
    maxWidth: 320,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ticket: {
    transform: [{ rotate: '-8deg' }],
    shadowColor: '#ffd561',
    shadowOpacity: 0.75,
    shadowRadius: 25,
    elevation: 12,
  },
  spark: { position: 'absolute' },
  sparkTop: { top: 30, right: 45 },
  sparkBottom: { bottom: 28, left: 35 },
  star: { fontSize: 24, color: '#fff2ae' },
  countdown: { alignItems: 'center', gap: 4 },
  countdownLabel: {
    fontFamily: fontFamilies.display,
    color: '#ffe18a',
    fontSize: 10,
    letterSpacing: 1.2,
    fontWeight: '900',
  },
  time: {
    fontFamily: fontFamilies.display,
    fontSize: 28,
    color: '#fff3bd',
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  entries: { fontFamily: fontFamilies.body, color: '#d4e9ff', fontSize: 13 },
  result: { fontFamily: fontFamilies.body, color: '#ffe18a', fontSize: 12, textAlign: 'center' },
  error: { color: '#bcdcff', fontSize: 12, textAlign: 'center' },
  actions: { width: '100%', flexDirection: 'row', gap: 10 },
  secondary: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#80c6ff88',
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff13',
  },
  primary: {
    flex: 1,
    minHeight: 48,
    borderRadius: 18,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: {
    fontFamily: fontFamilies.display,
    color: '#e8f5ff',
    fontSize: 11,
    fontWeight: '800',
  },
  primaryText: {
    fontFamily: fontFamilies.display,
    color: 'white',
    fontSize: 11,
    fontWeight: '900',
  },
});
