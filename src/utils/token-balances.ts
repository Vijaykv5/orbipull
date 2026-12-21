import { solanaNetwork, type SolanaNetwork } from './solana-network';

export type Token = 'usdc' | 'skr';

// All configured mints use six decimals. Sum base units before rounding for display.
export function formatBalance(token: Token, units: bigint, network: SolanaNetwork = solanaNetwork) {
  const dollar = token === 'usdc';
  const testToken = dollar && network.name === 'devnet';
  if (testToken && units > 0n && units < 10000n) return '<0.01 vUSDC';
  if (units > 0n && units < 10000n) return dollar ? '<$0.01' : '<0.01 SKR';
  const cents = (units + 5000n) / 10000n;
  const whole = (cents / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const fraction = (cents % 100n).toString().padStart(2, '0');
  if (testToken) return whole + '.' + fraction + ' vUSDC';
  return dollar
    ? '$' + whole + '.' + fraction
    : whole + (fraction === '00' ? '' : '.' + fraction) + ' SKR';
}

export async function readBalance(
  address: string, token: Token, signal: AbortSignal, network: SolanaNetwork = solanaNetwork,
) {
  const mint = network.mints[token];
  if (!mint) return 'Not available on ' + network.label;
  const response = await fetch(network.rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: token,
      method: 'getTokenAccountsByOwner',
      params: [address, { mint }, { encoding: 'jsonParsed', commitment: 'confirmed' }],
    }),
  });
  if (!response.ok) throw new Error(network.label + ' unavailable');
  const accounts = (await response.json()).result?.value;
  if (!Array.isArray(accounts)) throw new Error('No token data');
  let total = 0n;
  for (const account of accounts) {
    const info = account?.account?.data?.parsed?.info;
    if (
      info?.mint !== mint ||
      info?.owner !== address ||
      info.tokenAmount?.decimals !== 6 ||
      typeof info.tokenAmount.amount !== 'string' ||
      !/^\d+$/.test(info.tokenAmount.amount)
    )
      throw new Error('Invalid token account');
    total += BigInt(info.tokenAmount.amount);
  }
  return formatBalance(token, total, network);
}
