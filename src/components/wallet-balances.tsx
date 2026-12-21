import { LinearGradient } from 'expo-linear-gradient';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from './app-text';
import { useGame } from './game';
import { solanaNetwork } from '@/utils/solana-network';

export function WalletBalances({ open }: { open?: () => void }) {
  const { wallet } = useGame();
  const { usdc, skr } = wallet.balances;
  const isDevnet = solanaNetwork.name === 'devnet';
  const label = isDevnet
    ? `Devnet test token balance ${usdc ?? 'loading'}. No real dollar value.`
    : `Mainnet USDC ${usdc ?? 'loading'}, Seeker ${skr ?? 'loading'}.`;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={open ?? wallet.refresh}
      accessibilityLabel={label + (open ? ' Open wallet details' : ' Refresh balances')}
      style={({ pressed }) => [styles.stack, open && styles.header, pressed && { opacity: 0.8 }]}
    >
      <LinearGradient
        colors={['#ffffff', '#e4f3ff']}
        style={[styles.primary, open && styles.fullWidth]}
      >
        {open && (
          <LinearGradient colors={['#43aeff', '#1556db']} style={styles.plus}>
            <Text style={styles.sign}>+</Text>
          </LinearGradient>
        )}
        <Image source={require('../../assets/images/usdc.png')} style={styles.coin} />
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.value}>
          {usdc ?? '…'}
        </Text>
      </LinearGradient>
      <View style={[styles.secondary, open && styles.badge]}>
        {!isDevnet && <Image source={require('../../assets/images/skr.webp')} style={styles.skr} />}
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.units}>
          {isDevnet ? 'Devnet · test tokens' : (skr ?? '… SKR')}
        </Text>
      </View>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  header: { width: '100%', maxWidth: '100%' },
  fullWidth: { width: '100%', minWidth: 0, height: 46, borderRadius: 16 },
  badge: {
    width: '70%',
    height: 38,
    marginRight: 0,
    justifyContent: 'center',
    paddingHorizontal: 7,
  },
  stack: { alignSelf: 'center', alignItems: 'flex-end', maxWidth: '78%' },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 9,
    paddingRight: 15,
    borderRadius: 20,
    height: 48,
    minWidth: 151,
    justifyContent: 'center',
    zIndex: 1,
    borderWidth: 1,
    borderColor: '#ffffff',
  },
  plus: { alignItems: 'center', justifyContent: 'center', width: 29, height: 29, borderRadius: 15 },
  sign: { color: 'white', fontSize: 22, fontWeight: '800', lineHeight: 25 },
  coin: { width: 24, height: 24, borderRadius: 12 },
  value: {
    color: '#081c3b',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.6,
    flexShrink: 1,
    fontVariant: ['tabular-nums'],
  },
  secondary: {
    marginRight: 3,
    marginTop: -8,
    paddingTop: 9,
    paddingBottom: 5,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#65aeff66',
    borderBottomLeftRadius: 15,
    borderBottomRightRadius: 15,
    backgroundColor: '#173c72',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  skr: { width: 18, height: 18, borderRadius: 9 },
  units: { color: '#ecf7ff', fontSize: 11, fontWeight: '800', flexShrink: 1 },
});
