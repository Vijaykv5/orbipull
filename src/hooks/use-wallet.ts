import { ApiError, authenticate, challenge, request, verify } from '@/utils/game-api';
import { readBalance, type Token } from '@/utils/token-balances';
import { solanaNetwork } from '@/utils/solana-network';
import { isWalletCancellation, walletConnectionError } from '@/utils/wallet-errors';
import bs58 from 'bs58';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, TurboModuleRegistry } from 'react-native';
import nacl from 'tweetnacl';

type Provider = {
  connect(): Promise<{ publicKey: { toString(): string } }>;
  signMessage(message: Uint8Array): Promise<{ signature: Uint8Array }>;
  disconnect(): Promise<void>;
  on?(event: string, callback: () => void): void;
  off?(event: string, callback: () => void): void;
};
function browserWallet() {
  return (window as Window & { phantom?: { solana?: Provider } }).phantom?.solana;
}

export function useWallet() {
  const [session, setSession] = useState<{ address: string; token: string } | null>(null);
  const address = session?.address ?? '';
  const token = session?.token ?? '';
  useEffect(
    () => () => {
      if (token) void request('/session', token, undefined, 'DELETE').catch(() => {});
    },
    [token],
  );
  const [balances, setBalances] = useState<Partial<Record<Token, string>>>({});
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [connecting, setConnecting] = useState(false);
  const connectingRef = useRef(false);
  const pending = useRef<{
    key: Uint8Array;
    login?: { address: string; nonce: string; peer: Uint8Array };
  } | null>(null);

  useEffect(() => {
    const listener = Linking.addEventListener('url', async ({ url }) => {
      if (!pending.current || !url.startsWith('seekerlottery://?')) return;
      const { key, login } = pending.current;
      pending.current = null;
      try {
        const params = new URL(url).searchParams;
        if (params.has('errorCode')) {
          const failure = { code: Number(params.get('errorCode')), message: params.get('errorMessage') ?? '' };
          if (isWalletCancellation(failure)) { setError(''); return; }
          throw new Error(failure.message || 'Wallet authorization failed.');
        }
        const read = (name: string) => bs58.decode(params.get(name) ?? '');
        const peer = login?.peer ?? read('phantom_encryption_public_key');
        const data = nacl.box.open(read('data'), read('nonce'), peer, key);
        if (!data) throw new Error();
        const result = JSON.parse(new TextDecoder().decode(data));
        if (login) {
          setSession(await verify(login.address, login.nonce, result.signature));
          return;
        }
        const account = result.public_key;
        if (bs58.decode(account).length !== 32 || !result.session) throw new Error();
        if (solanaNetwork.name === 'devnet') {
          setSession({ address: account, token: '' });
          return;
        }
        const { nonce, message } = await challenge(account);
        const iv = Crypto.getRandomBytes(24);
        const payload = new TextEncoder().encode(
          JSON.stringify({
            message: bs58.encode(message),
            session: result.session,
            display: 'utf8',
          }),
        );
        pending.current = { key, login: { address: account, nonce, peer } };
        const query = new URLSearchParams({
          dapp_encryption_public_key: bs58.encode(nacl.box.keyPair.fromSecretKey(key).publicKey),
          nonce: bs58.encode(iv),
          payload: bs58.encode(nacl.box(payload, iv, peer, key)),
          redirect_link: 'seekerlottery://',
        });
        await Linking.openURL('https://phantom.app/ul/v1/signMessage?' + query.toString());
      } catch (cause) {
        pending.current = null;
        if (isWalletCancellation(cause)) { setError(''); return; }
        setError(
          cause instanceof ApiError
            ? cause.message
            : 'Wallet sign-in cancelled or invalid. Try again.',
        );
      } finally {
        if (!pending.current) { connectingRef.current = false; setConnecting(false); }
      }
    });
    return () => listener.remove();
  }, []);

  useEffect(() => {
    if (!address) return;
    let current: AbortController | undefined;
    function refresh() {
      current?.abort();
      const controller = new AbortController();
      current = controller;
      for (const token of ['usdc', 'skr'] as const) {
        if (!solanaNetwork.mints[token]) continue;
        const timeout = setTimeout(() => {
          if (!controller.signal.aborted)
            setBalances((old) => ({ ...old, [token]: 'Unavailable' }));
        }, 15000);
        readBalance(address, token, controller.signal)
          .catch(() => 'Unavailable')
          .then((value) => {
            clearTimeout(timeout);
            if (!controller.signal.aborted) setBalances((old) => ({ ...old, [token]: value }));
          });
      }
    }
    refresh();
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    const provider = Platform.OS === 'web' ? browserWallet() : undefined;
    function clearSession() {
      current?.abort();
      setSession(null);
      setBalances({});
    }
    provider?.on?.('disconnect', clearSession);
    provider?.on?.('accountChanged', clearSession);
    return () => {
      current?.abort();
      listener.remove();
      provider?.off?.('disconnect', clearSession);
      provider?.off?.('accountChanged', clearSession);
    };
  }, [address, revision]);

  async function connect() {
    if (connectingRef.current || connecting || address) return;
    connectingRef.current = true;
    setConnecting(true);
    setError('');
    try {
      if (Platform.OS === 'android') {
        if (!TurboModuleRegistry.get('SolanaMobileWalletAdapter')) {
          return setError('Open the Seeker development build to connect your wallet.');
        }
        const { transact } = await import('@solana-mobile/mobile-wallet-adapter-protocol');
        const { base64ToUint8Array, base64FromUint8Array } =
          await import('@solana-mobile/mobile-wallet-adapter-protocol/encoding');
        const account = await transact(async (wallet) => {
          const result = await wallet.authorize({
            chain: solanaNetwork.chain,
            identity: { name: 'Orbipull' },
          });
          const selected = result.accounts[0]?.address;
          if (!selected) throw new Error();
          const address = bs58.encode(base64ToUint8Array(selected));
          if (solanaNetwork.name === 'devnet') return { address, token: '' };
          return authenticate(address, async (message) => {
            const signed = await wallet.signMessages({
              addresses: [selected],
              payloads: [base64FromUint8Array(message)],
            });
            return base64ToUint8Array(signed.signed_payloads[0]).slice(-64);
          });
        });
        setSession(account);
        return;
      }
      if (Platform.OS === 'web') {
        const wallet = browserWallet();
        if (!wallet) return setError('Install Phantom or open this page in the Phantom browser.');
        const account = (await wallet.connect()).publicKey.toString();
        if (solanaNetwork.name === 'devnet') {
          setSession({ address: account, token: '' });
          return;
        }
        setSession(
          await authenticate(
            account,
            async (message) => (await wallet.signMessage(message)).signature,
          ),
        );
        return;
      }
      if (!Linking.createURL('').startsWith('seekerlottery:')) {
        return setError('Open a development build with Phantom installed to connect.');
      }
      const keys = nacl.box.keyPair.fromSecretKey(Crypto.getRandomBytes(32));
      pending.current = { key: keys.secretKey };
      const query = new URLSearchParams({
        app_url: 'seekerlottery://',
        redirect_link: 'seekerlottery://',
        dapp_encryption_public_key: bs58.encode(keys.publicKey),
        cluster: solanaNetwork.cluster,
      });
      await Linking.openURL('https://phantom.app/ul/v1/connect?' + query.toString());
    } catch (cause) {
      pending.current = null;
      setError(cause instanceof ApiError ? cause.message : walletConnectionError(cause));
    } finally {
      if (!pending.current) { connectingRef.current = false; setConnecting(false); }
    }
  }

  function disconnect() {
    pending.current = null;
    if (Platform.OS === 'web')
      void browserWallet()
        ?.disconnect()
        .catch(() => {});
    setSession(null);
    setBalances({});
    setError('');
  }
  function refresh() {
    setBalances({});
    setRevision((value) => value + 1);
  }
  const canSignTransactions = Platform.OS === 'android' && !!TurboModuleRegistry.get('SolanaMobileWalletAdapter');
  const sendTransaction = useCallback(async (payload: string) => {
    if (Platform.OS !== 'android' || !address) throw new Error('Paid rolls require the Seeker Android development build.');
    const { transact } = await import('@solana-mobile/mobile-wallet-adapter-protocol');
    const { base64ToUint8Array } = await import('@solana-mobile/mobile-wallet-adapter-protocol/encoding');
    return transact(async (wallet) => {
      const authorization = await wallet.authorize({ chain: solanaNetwork.chain, identity: { name: 'Orbipull' } });
      if (!authorization.accounts.some((a) => bs58.encode(base64ToUint8Array(a.address)) === address)) {
        throw new Error('Select the same wallet you connected to Orbipull.');
      }
      const result = await wallet.signAndSendTransactions({
        payloads: [payload],
        options: { commitment: 'confirmed', skip_preflight: false, max_retries: 3 },
      });
      const signature = result.signatures[0];
      if (!signature) throw new Error('Wallet did not return the submitted transaction signature.');
      return bs58.encode(base64ToUint8Array(signature));
    });
  }, [address]);
  const expire = useCallback((expired: string) => {
    setSession((old) => (old?.token === expired ? null : old));
    setError('Session expired. Reconnect your wallet.');
    setBalances({});
  }, []);
  return { expire, token, address, balances, error, connecting, connect, disconnect, refresh, sendTransaction, canSignTransactions };
}
