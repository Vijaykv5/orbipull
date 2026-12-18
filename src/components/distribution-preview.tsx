import { StyleSheet, View } from 'react-native';
import { AppText as Text } from './app-text';
import { plannedTiers } from '@/data/distribution';
import { fontFamilies } from '@/theme';

export function DistributionPreview() {
  return (
    <View
      style={styles.wrap}
      accessibilityLabel="Planned capsule odds and USDC returns. Spark 70 percent, 40 to 49 cents. Orbit 20 percent, 50 to 64 cents. Nova 8 percent, 65 to 79 cents. Eclipse 2 percent, 80 to 95 cents. Not active yet."
    >
      <Text style={styles.caption}>PLANNED USDC RETURNS · NOT LIVE</Text>
      <View style={styles.row}>
        {plannedTiers.map((tier) => (
          <View key={tier.name} style={styles.tier}>
            <Text style={[styles.name, { color: tier.color }]}>{tier.name}</Text>
            <Text style={styles.number}>{tier.probability}%</Text>
            <Text style={styles.range}>
              {tier.minCents}–{tier.maxCents}¢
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
