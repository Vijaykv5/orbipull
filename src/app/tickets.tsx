import { AppText as Text } from '@/components/app-text';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useGame } from '@/components/game';
import { TicketIcon } from '@/components/hicon-nav-icons';
import { fontFamilies, lotteryTheme } from '@/theme';

export default function Tickets() {
  const { wallet } = useGame();
  return <WalletTickets key={wallet.address} />;
}
function WalletTickets() {
  const { tickets, total, storageError, loading, refreshHistory, wallet } = useGame();
  const [page, setPage] = useState(0);
  const ticket = tickets[page];
  const number = ticket?.number ?? '';
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: lotteryTheme.screen }}>
      <ScrollView contentContainerStyle={styles.panel}>
        <Text style={styles.title}>My Tickets</Text>
        {storageError && (
          <Pressable onPress={() => void refreshHistory()}>
            <Text style={{ color: '#bbe4ff' }}>{storageError}</Text>
          </Pressable>
        )}
        {!ticket ? (
          <View style={styles.empty}>
            <TicketIcon size={52} color={lotteryTheme.button} />
            <Text style={styles.title}>
              {loading
                ? 'Loading tickets…'
                : !wallet.address
                  ? 'Connect your wallet'
                  : storageError
                    ? 'History unavailable'
                    : 'No tickets yet'}
            </Text>
            <Text style={{ color: 'white' }}>
              {wallet.address
                ? 'Roll a pack to collect your first ticket.'
                : 'Sign in to see your saved draws.'}
            </Text>
            <Pressable style={styles.pager} onPress={() => router.navigate('/')}>
              <Text style={styles.value}>Go to machine</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <LinearGradient
              colors={['#0846ac', '#1865c6', '#122d74']}
              start={{ x: 0, y: 1 }}
              end={{ x: 1, y: 0 }}
              style={styles.banner}
            >
              <View>
                <Text style={{ color: '#deefff' }}>Seeker Gacha</Text>
                <Text style={styles.title}>{ticket.prize ?? ticket.color + ' capsule'}</Text>
              </View>
              <Image
                source={require('../../assets/images/gacha.png')}
                style={{ height: 90, width: 54 }}
              />
            </LinearGradient>
            <View style={styles.paper}>
              <View style={styles.row}>
                <View>
                  <Text style={styles.hint}>Ticket number</Text>
                  <Text style={styles.value}>{number}</Text>
                </View>
                <View>
                  <Text style={styles.hint}>Date</Text>
                  <Text style={styles.value}>{new Date(ticket.date).toLocaleDateString()}</Text>
                </View>
              </View>
              <View style={[styles.row, { backgroundColor: '#ebeef6' }]}>
                <View>
                  <Text style={styles.hint}>Returned</Text>
                  <Text style={styles.value}>{ticket.returnLabel}</Text>
                </View>
                <View>
                  <Text style={styles.hint}>Round / entry</Text>
                  <Text style={styles.value}>{ticket.round} / {ticket.entry}</Text>
                </View>
              </View>
              <View style={styles.tear}>
                <View style={styles.cut} />
                <View style={styles.line} />
                <View style={styles.cut} />
              </View>
              <View style={{ paddingHorizontal: 24 }}>
                <Svg height={58} width="100%" viewBox="0 0 216 50" preserveAspectRatio="none">
                  {number.split('').map((digit, i) => (
                    <Path
                      key={i}
                      stroke="black"
                      strokeWidth={2}
                      d={('1' + Number(digit).toString(2).padStart(4, '0') + '01')
                        .split('')
                        .map(
                          (bit, j) =>
                            'M' + (i * 27 + j * 3) + ' 0v50' + (bit === '1' ? 'm1 0v-50' : ''),
                        )
                        .join(' ')}
                    />
                  ))}
                </Svg>
              </View>
              <Text style={[styles.hint, { textAlign: 'center', marginVertical: 22 }]}>Confirmed · returned to your wallet</Text>
            </View>
            <View style={styles.pager}>
              <Pressable
                accessibilityLabel="Newer ticket"
                disabled={!page}
                onPress={() => setPage(page - 1)}
                style={styles.arrow}
              >
                <Text style={{ fontSize: 24, opacity: page ? 1 : 0.3 }}>‹</Text>
              </Pressable>
              <Text style={styles.value}>
                {page + 1} / {total}
              </Text>
              <Pressable
                accessibilityLabel="Older ticket"
                disabled={ticket.roll === 1 || loading}
                onPress={async () => {
                  if (page + 1 === tickets.length && !(await refreshHistory(ticket.roll))) return;
                  setPage(page + 1);
                }}
                style={styles.arrow}
              >
                <Text style={{ fontSize: 24, opacity: ticket.roll > 1 ? 1 : 0.3 }}>›</Text>
              </Pressable>
            </View>
            <View style={styles.returns}>
              <Text style={styles.returnsTitle}>Recent returns</Text>
              {tickets.slice(0, 4).map((item) => (
                <View key={item.account} style={styles.returnRow}>
                  <View style={{ gap: 4 }}>
                    <Text style={styles.returnTier}>{item.prize}</Text>
                    <Text style={styles.returnTicket}>Ticket #{item.number}</Text>
                  </View>
                  <Text style={styles.returnAmount}>{item.returnLabel}</Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 20, gap: 14, width: '100%', maxWidth: 500, alignSelf: 'center', flexGrow: 1 },
  title: { fontFamily: fontFamilies.display, fontWeight: '900', color: 'white', fontSize: 21 },
  empty: { alignItems: 'center', justifyContent: 'center', gap: 16, flex: 1 },
  banner: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 20,
  },
  paper: {
    backgroundColor: 'white',
    borderRadius: 12,
    overflow: 'hidden',
    boxShadow: '0 12px 0 -4px #9d9ca3, 0 23px 0 -8px #565561',
    marginBottom: 18,
  },
  row: { padding: 19, flexDirection: 'row', justifyContent: 'space-between' },
  hint: { color: '#706f7e', fontFamily: fontFamilies.body, fontSize: 14, marginBottom: 6 },
  value: {
    fontFamily: fontFamilies.display,
    fontWeight: '800',
    fontSize: 16,
    color: lotteryTheme.screen,
  },
  tear: { flexDirection: 'row', alignItems: 'center', marginVertical: 24, marginHorizontal: -13 },
  cut: { backgroundColor: lotteryTheme.screen, width: 26, height: 26, borderRadius: 13 },
  line: { flex: 1, borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#bbb' },
  pager: {
    backgroundColor: lotteryTheme.button,
    borderRadius: 28,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    minHeight: 44,
    paddingHorizontal: 14,
  },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  returns: { marginTop: 10, backgroundColor: '#0d2c56', borderRadius: 22, padding: 18 },
  returnsTitle: { color: '#d3eaff', fontSize: 14, fontWeight: '800', marginBottom: 8 },
  returnRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#7fbaff33', gap: 12 },
  returnTier: { color: '#fff', fontSize: 13, fontWeight: '800' },
  returnTicket: { color: '#90b4dc', fontSize: 10 },
  returnAmount: { color: '#ffe18a', fontSize: 13, fontWeight: '800' },
});
