import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText as Text } from './app-text';
import { RewardCapsule } from './reward-capsule';
import { plannedTiers } from '@/data/distribution';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

// Presentation-only preview: do not use these labels to validate or calculate payouts.
const previewRanges = {
  Spark: '0.30–0.69',
  Orbit: '0.70–1.50',
  Nova: '1.50–3.00',
  Eclipse: '3.00–10.00',
} as const;

export function ReturnsInfo() {
  const [visible, setVisible] = useState(false);
  const reduced = useReducedMotion();
  const close = () => setVisible(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="What's inside? View reward tiers" hitSlop={{ top: 8, bottom: 0, left: 6, right: 6 }} onPress={() => setVisible(true)} style={({ pressed }) => [styles.tab, pressed && { backgroundColor: '#dcefff' }]}>
        <Text style={styles.tabText}>What’s inside?</Text>
      </Pressable>
      <Modal visible={visible} transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={close} statusBarTranslucent>
        <View style={styles.overlay}>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss reward tiers" onPress={close} style={StyleSheet.absoluteFill} />
          <SafeAreaView edges={['bottom']} style={styles.sheet} accessibilityViewIsModal>
            <View style={styles.handle} />
            <View style={styles.heading}>
              <View style={{ flex: 1, gap: 9 }}>
                <Text style={styles.eyebrow}>REWARD RANGE PREVIEW</Text>
                <Text accessibilityRole="header" style={styles.title}>Four reward tiers.</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Close reward tiers" onPress={close} style={styles.close}><Text style={styles.closeText}>×</Text></Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
              <View style={styles.grid}>
                {plannedTiers.map((tier, index) => (
                  <View key={tier.name} style={styles.tier}>
                    <RewardCapsule tier={index} />
                    <Text style={styles.name}>{tier.name}</Text>
                    <Text numberOfLines={1} adjustsFontSizeToFit style={styles.amount}>{previewRanges[tier.name]} USDC</Text>
                    <View style={styles.oddsBadge}><Text style={styles.odds}>{tier.probability}% chance</Text></View>
                  </View>
                ))}
              </View>
              <View style={styles.footer}><Text style={styles.note}>Preview ranges only. Live payouts follow the current contract.</Text></View>
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  tab: { position: 'absolute', right: 0, top: 0, height: 32, minWidth: 140, paddingHorizontal: 14, borderTopLeftRadius: 12, borderTopRightRadius: 12, backgroundColor: '#f2f8ff', borderWidth: 1, borderBottomWidth: 0, borderColor: '#bcdcff', alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  tabText: { fontSize: 10, color: '#103770', fontWeight: '800' },
  overlay: { flex: 1, backgroundColor: '#020a18aa', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 540, maxHeight: '88%', borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: '#fcfdff', paddingHorizontal: 22 },
  handle: { height: 4, width: 36, borderRadius: 2, backgroundColor: '#d7dce3', alignSelf: 'center', marginTop: 11 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 24, paddingBottom: 16 },
  eyebrow: { fontSize: 9, letterSpacing: 1.4, color: '#657388', fontWeight: '700' },
  title: { fontSize: 23, fontWeight: '900', letterSpacing: -0.8, color: '#101c2e' },
  close: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: '#e1e6ed', backgroundColor: '#f4f6f9', alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  closeText: { color: '#47566a', fontSize: 25, lineHeight: 28 },
  content: { paddingBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 22 },
  tier: { width: '47%', flexGrow: 1, alignItems: 'center', paddingBottom: 3 },
  name: { fontSize: 18, letterSpacing: -0.5, color: '#142139', fontWeight: '800', marginTop: 1 },
  amount: { fontSize: 11, color: '#4c5a70', marginTop: 8, fontWeight: '600', maxWidth: '100%' },
  oddsBadge: { backgroundColor: '#edf1f6', paddingVertical: 5, paddingHorizontal: 9, borderRadius: 6, marginTop: 9 },
  odds: { color: '#647189', fontSize: 9, fontWeight: '600' },
  footer: { marginTop: 24, paddingTop: 16, paddingBottom: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#dce2eb' },
  note: { color: '#6a778b', fontSize: 10, textAlign: 'center', lineHeight: 18 },
});
