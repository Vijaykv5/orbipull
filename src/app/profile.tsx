import { AppText as Text } from '@/components/app-text';
import { ProfileIcon } from '@/components/profile-icon';
import { TicketIcon } from '@/components/hicon-nav-icons';
import { useGame } from '@/components/game';
import { lotteryTheme } from '@/theme';
import { solanaNetwork } from '@/utils/solana-network';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function Profile() {
  const { wallet, total, entries, loading, muted, toggleMusic } = useGame();
  const [showAddress, setShowAddress] = useState(false);
  const connected = !!wallet.address;
  const shortAddress = connected ? `${wallet.address.slice(0, 5)}…${wallet.address.slice(-5)}` : '';
  const balance = wallet.balances.usdc?.replace(/\s+USDC$/, '') ?? '…';
  const stat = (value: number) => connected && !loading ? String(value) : '—';
  return (
    <LinearGradient colors={['#0b2349', '#07152e', lotteryTheme.screen]} locations={[0, 0.38, 1]} style={styles.screen}>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <View style={styles.heading}>
            <View>
              <Text style={styles.eyebrow}>YOUR ACCOUNT</Text>
              <Text accessibilityRole="header" style={styles.title}>Profile</Text>
            </View>
            <Text style={styles.brand}>orbipull.</Text>
          </View>

          <View style={styles.connection}>
            <View style={[styles.connectionDot, !connected && styles.offlineDot]} />
            <Text style={styles.connectionText}>{connected ? 'Wallet connected' : 'Connect to get started'}</Text>
          </View>

          <LinearGradient colors={['#f3faff', '#d9edff']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.walletCard}>
            <View style={styles.walletTop}>
              <View style={styles.walletLabel}>
                <ProfileIcon name="wallet" color="#244a78" size={18} />
                <Text style={styles.walletEyebrow}>{connected ? 'YOUR BALANCE' : 'YOUR WALLET'}</Text>
              </View>
              {connected && (
                <Pressable accessibilityRole="button" accessibilityLabel="Refresh wallet balance" hitSlop={4}
                  onPress={wallet.refresh} style={({ pressed }) => [styles.refresh, pressed && styles.pressed]}>
                  <ProfileIcon name="refresh" color="#245287" size={19} />
                </Pressable>
              )}
            </View>
            {connected ? (
              <>
                <View style={styles.balanceRow}>
                  <Image source={require('../../assets/images/usdc.png')} style={styles.coin} />
                  <View style={styles.balanceCopy}>
                    <Text numberOfLines={1} adjustsFontSizeToFit style={styles.balance}>{balance}</Text>
                    <Text style={styles.currency}>USDC</Text>
                  </View>
                </View>
                {solanaNetwork.name === 'mainnet' && (
                  <View style={styles.skrRow}>
                    <Image source={require('../../assets/images/skr.webp')} style={styles.skrCoin} />
                    <Text style={styles.addressText}>{wallet.balances.skr ?? '… SKR'}</Text>
                  </View>
                )}
                <Pressable accessibilityRole="button" accessibilityLabel={showAddress ? 'Hide full wallet address' : 'Show full wallet address'}
                  accessibilityState={{ expanded: showAddress }} onPress={() => setShowAddress(value => !value)}
                  style={({ pressed }) => [styles.addressRow, pressed && styles.pressed]}>
                  <Text style={styles.addressText}>{shortAddress}</Text>
                  <View style={styles.addressAction}>
                    <Text style={styles.addressHint}>{showAddress ? 'Hide' : 'Wallet address'}</Text>
                    <ProfileIcon name="chevron" color="#4e6e94" size={16} />
                  </View>
                </Pressable>
                {showAddress && <Text selectable style={styles.fullAddress}>{wallet.address}</Text>}
              </>
            ) : (
              <>
                <Text style={styles.guestTitle}>Make it yours.</Text>
                <Text style={styles.guestCopy}>Connect your wallet to keep your tickets and returns in one place.</Text>
                <Pressable accessibilityRole="button" disabled={wallet.connecting} onPress={wallet.connect}
                  style={({ pressed }) => [styles.connectButton, pressed && styles.pressed, wallet.connecting && { opacity: 0.6 }]}>
                  <Text style={styles.connectText}>{wallet.connecting ? 'Connecting…' : 'Connect wallet'}</Text>
                  <ProfileIcon name="arrow" color="white" size={20} />
                </Pressable>
              </>
            )}
          </LinearGradient>

          <View style={styles.collection}>
            <View style={styles.collectionTop}>
              <View style={styles.sectionHeading}>
                <TicketIcon size={19} color="#9ddfff" />
                <Text style={styles.sectionTitle}>Your collection</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="View your tickets" onPress={() => router.navigate('/tickets')}
                style={({ pressed }) => [styles.ticketLink, pressed && styles.pressed]}>
                <Text style={styles.linkText}>View tickets</Text>
                <ProfileIcon name="arrow" size={16} />
              </Pressable>
            </View>
            <View style={styles.stats}>
              <View style={styles.stat}>
                <Text style={styles.statNumber}>{stat(total)}</Text>
                <Text style={styles.statLabel}>Tickets collected</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.stat}>
                <Text style={styles.statNumber}>{stat(entries)}</Text>
                <Text style={styles.statLabel}>In this draw</Text>
              </View>
            </View>
          </View>

          <Text style={styles.settingsLabel}>PREFERENCES</Text>
          <View style={styles.preference}>
            <View style={styles.settingIcon}><ProfileIcon name="sound" /></View>
            <View style={styles.settingCopy}>
              <Text style={styles.sectionTitle}>Arcade sounds</Text>
              <Text style={styles.settingDetail}>Music & capsule effects</Text>
            </View>
            <Switch accessibilityLabel="Arcade music and sound effects" value={!muted} onValueChange={toggleMusic}
              trackColor={{ false: '#34445e', true: '#2578df' }} thumbColor={!muted ? '#e8f8ff' : '#aebdd2'} ios_backgroundColor="#34445e" />
          </View>

          {connected && (
            <Pressable accessibilityRole="button" onPress={wallet.disconnect}
              style={({ pressed }) => [styles.disconnect, pressed && styles.pressed]}>
              <ProfileIcon name="logout" color="#a8b8d2" size={18} />
              <Text style={styles.disconnectText}>Disconnect wallet</Text>
            </Pressable>
          )}
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 500, alignSelf: 'center', paddingHorizontal: 22, paddingTop: 20, paddingBottom: 24 },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  eyebrow: { color: '#85a6ce', fontSize: 11, letterSpacing: 2, marginBottom: 7 },
  title: { color: '#fff', fontSize: 28, fontWeight: '800', letterSpacing: -1 },
  brand: { color: '#94c9fb', fontSize: 12, fontWeight: '800', letterSpacing: -0.4 },
  offlineDot: { backgroundColor: '#8da4c5' },
  connection: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, borderRadius: 12, paddingHorizontal: 11, paddingVertical: 9, backgroundColor: '#173455', marginBottom: 24 },
  connectionDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#88efd2' },
  connectionText: { color: '#bed4ee', fontSize: 10 },
  walletCard: { borderRadius: 25, padding: 20, borderWidth: 1, borderColor: '#ffffff99' },
  walletTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 36 },
  walletLabel: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  walletEyebrow: { color: '#42628a', fontSize: 12, fontWeight: '800', letterSpacing: 1.3 },
  refresh: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 20, backgroundColor: '#ffffff88' },
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: 13, marginTop: 12, marginBottom: 20 },
  coin: { width: 36, height: 36, borderRadius: 18 },
  balanceCopy: { flex: 1, gap: 5 },
  balance: { color: '#102b50', fontSize: 34, fontWeight: '800', letterSpacing: -1.7, fontVariant: ['tabular-nums'] },
  currency: { color: '#58749a', fontSize: 10, fontWeight: '800', letterSpacing: 1.4 },
  skrRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 16 },
  skrCoin: { width: 18, height: 18, borderRadius: 9 },
  addressRow: { minHeight: 44, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#96b6d088', paddingTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  addressText: { color: '#284d7a', fontSize: 11 },
  addressAction: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  addressHint: { color: '#58749a', fontSize: 9 },
  fullAddress: { color: '#284d7a', fontSize: 12, lineHeight: 20, paddingTop: 10 },
  guestTitle: { color: '#102b50', fontSize: 24, fontWeight: '800', letterSpacing: -0.7, marginTop: 12 },
  guestCopy: { color: '#4a678d', fontSize: 12, lineHeight: 20, marginTop: 10 },
  connectButton: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 52, paddingHorizontal: 18, borderRadius: 16, backgroundColor: '#165fd1', marginTop: 20 },
  connectText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  collection: { marginTop: 20, padding: 18, borderWidth: 1, borderColor: '#7bb9ff24', borderRadius: 22, backgroundColor: '#102343' },
  collectionTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 12, rowGap: 4 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { color: '#e4efff', fontSize: 12, fontWeight: '800' },
  ticketLink: { minHeight: 44, flexDirection: 'row', gap: 6, alignItems: 'center' },
  linkText: { color: '#9ccfff', fontSize: 9 },
  stats: { flexDirection: 'row', alignItems: 'center', paddingTop: 14, paddingBottom: 4 },
  stat: { flex: 1, gap: 9 },
  statNumber: { color: '#fff', fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] },
  statLabel: { color: '#91a9c9', fontSize: 11, lineHeight: 16 },
  divider: { width: 1, height: 42, backgroundColor: '#7599ca26', marginRight: 20 },
  settingsLabel: { color: '#6f8aaf', fontSize: 10, letterSpacing: 1.5, marginTop: 27, marginBottom: 12 },
  preference: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: '#102343', borderWidth: 1, borderColor: '#7bb9ff18' },
  settingIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#1c3558', alignItems: 'center', justifyContent: 'center' },
  settingCopy: { flex: 1, gap: 6 },
  settingDetail: { color: '#859cbb', fontSize: 11, lineHeight: 15 },
  disconnect: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, minHeight: 48, marginTop: 18 },
  disconnectText: { color: '#a8b8d2', fontSize: 10 },
  pressed: { opacity: 0.68 },
});
