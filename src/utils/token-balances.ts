export const mints = {
  usdc: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  skr: 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3',
} as const;
export type Token = keyof typeof mints;

// Both mainnet mints use six decimals. Sum base units before rounding for display.
export function formatBalance(token: Token, units: bigint) {
  const dollar = token === 'usdc';
  if (units > 0n && units < 10000n) return dollar ? '<$0.01' : '<0.01 SKR';
  const cents = (units + 5000n) / 10000n;
  const whole = (cents / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const fraction = (cents % 100n).toString().padStart(2, '0');
  return dollar
    ? '$' + whole + '.' + fraction
    : whole + (fraction === '00' ? '' : '.' + fraction) + ' SKR';
}

export async function readBalance(address: string, token: Token, signal: AbortSignal) {
  const mint = mints[token];
  const response = await fetch('https://api.mainnet-beta.solana.com', {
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
  if (!response.ok) throw new Error('Mainnet unavailable');
  const accounts = (await response.json()).result?.value;
  if (!Array.isArray(accounts)) throw new Error('No token data');
  let total = 0n;
  for (const account of accounts) {
    const info = account?.account?.data?.parsed?.info;
    if (
      info?.mint !== mint ||
      info?.owner !== address ||
      info.tokenAmount?.decimals !== 6 ||
      !/^\d+$/.test(info.tokenAmount.amount)
    )
      throw new Error('Invalid token account');
    total += BigInt(info.tokenAmount.amount);
  }
  return formatBalance(token, total);
}
