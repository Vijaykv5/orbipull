import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText as Text } from './app-text';
import { plannedTiers } from '@/data/distribution';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { solanaNetwork } from '@/utils/solana-network';

export function ReturnsInfo() {
  const [visible, setVisible] = useState(false);
  const reduced = useReducedMotion();
  const unit = solanaNetwork.name === 'devnet' ? 'vUSDC' : 'USDC';
  const close = () => setVisible(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="View all roll returns and odds" onPress={() => setVisible(true)} style={({ pressed }) => [styles.pill, pressed && { opacity: 0.75 }]}>
        <Text style={styles.pillText}>View returns ⓘ</Text>
      </Pressable>
      <Modal visible={visible} transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={close} statusBarTranslucent>
        <View style={styles.overlay}>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss returns" onPress={close} style={StyleSheet.absoluteFill} />
          <SafeAreaView edges={['bottom']} style={styles.sheet} accessibilityViewIsModal>
            <View style={styles.handle} />
            <View style={styles.heading}>
              <Text accessibilityRole="header" style={styles.title}>Every roll, explained</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close returns" onPress={close} style={styles.close}><Text style={styles.closeText}>×</Text></Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.content}>
              <Text style={styles.description}>Each roll costs 1 {unit}. Your tier decides the range of your return.</Text>
              {plannedTiers.map((tier) => (
                <View key={tier.name} style={styles.tier}>
                  <View style={[styles.dot, { backgroundColor: tier.color }]} />
                  <View style={styles.tierName}><Text style={[styles.name, { color: tier.color }]}>{tier.name}</Text><Text style={styles.odds}>{tier.probability}% chance</Text></View>
                  <Text style={styles.amount}>{(tier.minCents / 100).toFixed(2)}–{(tier.maxCents / 100).toFixed(2)} {unit}</Text>
                </View>
              ))}
              <Text style={styles.note}>Your return goes straight back to your wallet. Each completed roll also adds one lottery entry.</Text>
              {solanaNetwork.name === 'devnet' && <Text style={styles.test}>Devnet · test tokens with no real dollar value</Text>}
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  pill: { minHeight: 36, paddingHorizontal: 18, borderRadius: 18, backgroundColor: '#edf7ff', borderWidth: 1, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  pillText: { fontSize: 11, color: '#103770', fontWeight: '800' },
  overlay: { flex: 1, backgroundColor: '#020a18bb', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 540, maxHeight: '85%', borderTopLeftRadius: 30, borderTopRightRadius: 30, backgroundColor: '#0b2348', borderWidth: 1, borderColor: '#73baff55', paddingHorizontal: 22 },
  handle: { height: 4, width: 38, borderRadius: 2, backgroundColor: '#80b4e366', alignSelf: 'center', marginTop: 12 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 10 },
  title: { fontSize: 19, fontWeight: '900', color: '#fff', flexShrink: 1 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  closeText: { color: '#cce7ff', fontSize: 30 },
  content: { paddingBottom: 24, gap: 14 },
  description: { color: '#bcd6f2', fontSize: 13, lineHeight: 21, marginBottom: 4 },
  tier: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#ffffff09', borderRadius: 18, padding: 15 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  tierName: { flex: 1, gap: 5 },
  name: { fontSize: 14, fontWeight: '800' },
  odds: { color: '#96b9e0', fontSize: 11 },
  amount: { fontSize: 12, color: '#f1f8ff', fontWeight: '800', flexShrink: 1 },
  note: { color: '#bcd6f2', fontSize: 12, lineHeight: 20, marginTop: 4 },
  test: { fontSize: 10, color: '#80b6e5', textAlign: 'center' },
});
