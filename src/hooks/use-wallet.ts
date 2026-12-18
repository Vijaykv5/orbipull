import bs58 from 'bs58';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, TurboModuleRegistry } from 'react-native';
import nacl from 'tweetnacl';

type Provider = {
  connect(): Promise<{ publicKey: { toString(): string } }>;
  disconnect(): Promise<void>;
};
function browserWallet() {
  return (window as Window & { phantom?: { solana?: Provider } }).phantom?.solana;
}

export function useWallet() {
  const [address, setAddress] = useState('');
  const [balance, setBalance] = useState('');
  const [error, setError] = useState('');
  const [connecting, setConnecting] = useState(false);
  const pending = useRef<Uint8Array | null>(null);

  useEffect(() => {
    const listener = Linking.addEventListener('url', ({ url }) => {
      if (!pending.current || !url.startsWith('seekerlottery://?')) return;
      const key = pending.current;
      pending.current = null;
      try {
        const params = new URL(url).searchParams;
        const read = (name: string) => bs58.decode(params.get(name) ?? '');
        const data = nacl.box.open(
          read('data'),
          read('nonce'),
          read('phantom_encryption_public_key'),
          key,
        );
        if (!data) throw new Error();
        const account = JSON.parse(new TextDecoder().decode(data)).public_key;
        if (bs58.decode(account).length !== 32) throw new Error();
        setAddress(account);
      } catch {
        setError('Wallet connection cancelled or invalid. Try again.');
      }
    });
    return () => listener.remove();
  }, []);

  useEffect(() => {
    if (!address) return;
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch('https://api.mainnet-beta.solana.com', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getBalance', params: [address] }),
        });
        const amount = (await response.json()).result?.value;
        if (typeof amount !== 'number') throw new Error();
        if (!controller.signal.aborted)
          setBalance((amount / 1e9).toLocaleString('en-US', { maximumFractionDigits: 9 }) + ' SOL');
      } catch {
        if (!controller.signal.aborted) setBalance('Unavailable');
      }
    }
    void refresh();
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => {
      controller.abort();
      listener.remove();
    };
  }, [address]);

  async function connect() {
    if (connecting || address) return;
    setConnecting(true);
    setError('');
    try {
      if (Platform.OS === 'android') {
        if (!TurboModuleRegistry.get('SolanaMobileWalletAdapter')) {
          return setError('Open the Seeker development build to connect your wallet.');
        }
        const { transact } = await import('@solana-mobile/mobile-wallet-adapter-protocol');
        const { base64ToUint8Array } =
          await import('@solana-mobile/mobile-wallet-adapter-protocol/encoding');
        const account = await transact(async (wallet) => {
          const result = await wallet.authorize({
            chain: 'solana:mainnet',
            identity: { name: 'Seeker Lottery' },
          });
          return result.accounts[0]?.address;
        });
        if (!account) throw new Error();
        const bytes = base64ToUint8Array(account);
        if (bytes.length !== 32) throw new Error();
        setAddress(bs58.encode(bytes));
        return;
      }
      if (Platform.OS === 'web') {
        const wallet = browserWallet();
        if (!wallet) return setError('Install Phantom or open this page in the Phantom browser.');
        setAddress((await wallet.connect()).publicKey.toString());
        return;
      }
      if (!Linking.createURL('').startsWith('seekerlottery:')) {
        return setError('Open a development build with Phantom installed to connect.');
      }
      const keys = nacl.box.keyPair.fromSecretKey(Crypto.getRandomBytes(32));
      pending.current = keys.secretKey;
      const query = new URLSearchParams({
        app_url: 'seekerlottery://',
        redirect_link: 'seekerlottery://',
        dapp_encryption_public_key: bs58.encode(keys.publicKey),
        cluster: 'mainnet-beta',
      });
      await Linking.openURL('https://phantom.app/ul/v1/connect?' + query.toString());
    } catch (cause) {
      pending.current = null;
      const code = (cause as { code?: string })?.code;
      if (code === 'ERROR_WALLET_NOT_FOUND') {
        setError('Set up Seed Vault Wallet or another compatible wallet on your device.');
      } else if (code === 'ERROR_SESSION_TIMEOUT') {
        setError('Wallet timed out. Tap Connect wallet to retry.');
      } else {
        setError('Wallet connection did not finish. Tap to retry.');
      }
    } finally {
      setConnecting(false);
    }
  }

  function disconnect() {
    pending.current = null;
    if (Platform.OS === 'web')
      void browserWallet()
        ?.disconnect()
        .catch(() => {});
    setAddress('');
    setBalance('');
    setError('');
  }
  return { address, balance, error, connecting, connect, disconnect };
}
