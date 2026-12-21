const networks = {
  devnet: {
    name: 'devnet',
    label: 'Devnet',
    chain: 'solana:devnet',
    cluster: 'devnet',
    rpcUrl: 'https://api.devnet.solana.com',
    mints: { usdc: '6KX9DbdQrH1HYEaE7xfbf1S9ody29TxuUdjcuaN6qFr', skr: null },
  },
  mainnet: {
    name: 'mainnet',
    label: 'Mainnet',
    chain: 'solana:mainnet',
    cluster: 'mainnet-beta',
    rpcUrl: 'https://api.mainnet-beta.solana.com',
    mints: {
      usdc: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      skr: 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3',
    },
  },
} as const;

export type SolanaNetwork = (typeof networks)[keyof typeof networks];

export function getSolanaNetwork(value: string | undefined): SolanaNetwork {
  if (value === undefined || value === '' || value === 'mainnet') return networks.mainnet;
  if (value === 'devnet') return networks.devnet;
  throw new Error('EXPO_PUBLIC_SOLANA_NETWORK must be devnet or mainnet');
}

// Expo requires a static process.env property access to inline this at bundle time.
export const solanaNetwork = getSolanaNetwork(process.env.EXPO_PUBLIC_SOLANA_NETWORK);
