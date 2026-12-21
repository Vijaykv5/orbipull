import { StyleSheet, View } from 'react-native';
import { AppText as Text } from './app-text';
import { plannedTiers } from '@/data/distribution';
import { fontFamilies } from '@/theme';
import { solanaNetwork } from '@/utils/solana-network';

export function DistributionPreview() {
  return (
    <View
      style={styles.wrap}
      accessibilityLabel="Contract tier odds. Spark 70 percent, return 0.40 to 0.49. Orbit 20 percent, return 0.50 to 0.64. Nova 8 percent, return 0.65 to 0.79. Eclipse 2 percent, return 0.80 to 0.95. Devnet uses test vUSDC."
    >
      <Text style={styles.caption}>{solanaNetwork.name === 'devnet' ? 'DEVNET vUSDC RETURNS · 1 vUSDC PER ROLL' : 'MAINNET PAID ROLLS NOT ENABLED'}</Text>
      <View style={styles.row}>
        {plannedTiers.map((tier) => (
          <View key={tier.name} style={styles.tier}>
            <Text style={[styles.name, { color: tier.color }]}>{tier.name}</Text>
            <Text style={styles.number}>{tier.probability}%</Text>
            <Text style={styles.range}>
              {(tier.minCents / 100).toFixed(2)}–{(tier.maxCents / 100).toFixed(2)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: 19, marginTop: 5, alignItems: 'center', gap: 5 },
  caption: {
    fontFamily: fontFamilies.display,
    fontSize: 8,
    fontWeight: '800',
    color: '#97c9ef',
    letterSpacing: 0.6,
  },
  row: { width: '100%', flexDirection: 'row', justifyContent: 'space-around' },
  tier: { minWidth: 66, alignItems: 'center', gap: 1 },
  name: { fontFamily: fontFamilies.display, fontWeight: '800', fontSize: 10 },
  number: { fontFamily: fontFamilies.display, color: '#f7fbff', fontWeight: '900', fontSize: 12 },
  range: { fontFamily: fontFamilies.body, color: '#bcdcff', fontSize: 9 },
});
