import { DrawBanner } from '@/components/draw-banner';
import { AppText as Text } from '@/components/app-text';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Stop, Ellipse } from 'react-native-svg';
import { useGame } from '@/components/game';
import { GachaMachine } from '@/components/gacha-machine';
import { GameHeader } from '@/components/game-header';
import { DistributionPreview } from '@/components/distribution-preview';
import { lotteryTheme } from '@/theme';

export default function HomeScreen() {
  const { wallet, storageError, record } = useGame();
  const [height, setHeight] = useState(0);
  return (
    <LinearGradient
      colors={['#0a2042', '#050f24', '#0a1f48', lotteryTheme.screen]}
      locations={[0, 0.34, 0.75, 1]}
      style={{ flex: 1 }}
    >
      <StatusBar style="light" />
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <RadialGradient id="halo">
              <Stop offset="0" stopColor="#126cff" stopOpacity={0.48} />
              <Stop offset="1" stopColor="#126cff" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx="50%" cy="46%" rx="57%" ry="39%" fill="url(#halo)" />
        </Svg>
        <GameHeader />
        <DrawBanner />
        <DistributionPreview />
        {!!(wallet.error || storageError) && (
          <Text style={styles.error}>{wallet.error || storageError}</Text>
        )}
        <View
          style={styles.stage}
          onLayout={({ nativeEvent: { layout } }) =>
            setHeight(Math.max(0, Math.min(layout.width * 1.04, (layout.height - 120) * 0.89, 430)))
          }
        >
          {height > 0 && <GachaMachine key={wallet.address} height={height} onRoll={record} />}
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%', maxWidth: 540, alignSelf: 'center' },
  error: { color: '#a6d6ff', textAlign: 'right', marginHorizontal: 20, marginTop: 6 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'space-evenly' },
});
