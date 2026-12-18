import { AppText as Text } from '@/components/app-text';
import { router } from 'expo-router';
import { Image, Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGame } from '@/components/game';
import { fontFamilies, lotteryTheme } from '@/theme';

export default function Profile() {
  const { wallet, tickets, muted, toggleMusic } = useGame();
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: lotteryTheme.screen }}>
      <ScrollView contentContainerStyle={styles.panel}>
        <Text style={styles.title}>My Profile</Text>
        <Image source={require('../../assets/images/seeker-avatar-v2.png')} style={styles.avatar} />
        <Text style={styles.title}>{wallet.address ? wallet.balance || 'Loading…' : 'Guest'}</Text>
        <Text selectable style={styles.detail}>
          {wallet.address || 'Connect your Solana wallet to view your SOL balance.'}
        </Text>
        {!!wallet.error && <Text style={styles.detail}>{wallet.error}</Text>}
        <Pressable
          disabled={wallet.connecting}
          style={[styles.action, { backgroundColor: '#1466de' }]}
          onPress={wallet.address ? wallet.disconnect : wallet.connect}
        >
          <Text style={styles.label}>
            {wallet.address
              ? 'Disconnect wallet'
              : wallet.connecting
                ? 'Connecting…'
                : 'Connect wallet'}
          </Text>
        </Pressable>
        <Pressable style={styles.action} onPress={() => router.navigate('/tickets')}>
          <Text style={styles.label}>My Tickets · {tickets.length}</Text>
        </Pressable>
        <Pressable style={styles.action} onPress={toggleMusic}>
          <Text style={styles.label}>{muted ? 'Unmute music' : 'Mute music'}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  panel: { padding: 22, gap: 16, width: '100%', maxWidth: 480, alignSelf: 'center' },
  title: {
    color: 'white',
    fontFamily: fontFamilies.display,
    fontWeight: '900',
    fontSize: 22,
    textAlign: 'center',
  },
  avatar: { alignSelf: 'center', width: 116, height: 116, borderRadius: 38, marginTop: 32 },
  detail: { color: '#d6d2e5', textAlign: 'center', fontFamily: fontFamilies.body, fontSize: 16 },
  action: { padding: 18, borderRadius: 28, backgroundColor: lotteryTheme.raisedSurface },
  label: {
    color: 'white',
    textAlign: 'center',
    fontFamily: fontFamilies.display,
    fontWeight: '800',
    fontSize: 16,
  },
});
