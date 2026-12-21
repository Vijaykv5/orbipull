import { afterEach, expect, spyOn, test } from 'bun:test';
import { getSolanaNetwork } from './solana-network';
import { formatBalance, readBalance } from './token-balances';

const devnet = getSolanaNetwork('devnet');
const mainnet = getSolanaNetwork('mainnet');
const owner = 'ATq1RnpGTHgwEoNiGCR6eKHKPp9ekyWeqpPYqMbi9cFY';
const signal = new AbortController().signal;
let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, 'fetch'>> | undefined;
afterEach(() => fetchSpy?.mockRestore());

function mockAccounts(mint: string, amounts: (string | number)[], wallet = owner, decimals = 6) {
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({
    result: { value: amounts.map((amount) => ({
      account: { data: { parsed: { info: {
        mint, owner: wallet, tokenAmount: { amount, decimals },
      } } } },
    })) },
  }));
}

test('network defaults to mainnet and rejects misspellings instead of selecting another chain', () => {
  expect(getSolanaNetwork(undefined).name).toBe('mainnet');
  expect(getSolanaNetwork('').name).toBe('mainnet');
  expect(devnet.chain).toBe('solana:devnet');
  expect(devnet.cluster).toBe('devnet');
  expect(mainnet.chain).toBe('solana:mainnet');
  expect(mainnet.cluster).toBe('mainnet-beta');
  expect(() => getSolanaNetwork('devnte')).toThrow();
});

test('devnet reads the mock mint from devnet and displays vUSDC without a dollar sign', async () => {
  mockAccounts(devnet.mints.usdc, ['20000000']);
  expect(await readBalance(owner, 'usdc', signal, devnet)).toBe('20.00 vUSDC');
  const [url, options] = fetchSpy!.mock.calls[0];
  expect(url).toBe('https://api.devnet.solana.com');
  expect(options?.signal).toBe(signal);
  expect(JSON.parse(options!.body as string).params).toEqual([
    owner, { mint: devnet.mints.usdc }, { encoding: 'jsonParsed', commitment: 'confirmed' },
  ]);
});

test('mainnet reads canonical USDC and SKR from mainnet', async () => {
  mockAccounts(mainnet.mints.usdc, ['1234560000']);
  expect(await readBalance(owner, 'usdc', signal, mainnet)).toBe('$1,234.56');
  expect(fetchSpy!.mock.calls[0][0]).toBe('https://api.mainnet-beta.solana.com');
  expect(JSON.parse(fetchSpy!.mock.calls[0][1]!.body as string).params[1]).toEqual({ mint: mainnet.mints.usdc });
  fetchSpy!.mockRestore();
  mockAccounts(mainnet.mints.skr!, ['12000000']);
  expect(await readBalance(owner, 'skr', signal, mainnet)).toBe('12 SKR');
  expect(JSON.parse(fetchSpy!.mock.calls[0][1]!.body as string).params[1]).toEqual({ mint: mainnet.mints.skr });
});

test('devnet never queries a mainnet SKR mint', async () => {
  mockAccounts(mainnet.mints.skr!, []);
  expect(await readBalance(owner, 'skr', signal, devnet)).toBe('Not available on Devnet');
  expect(fetchSpy).not.toHaveBeenCalled();
});

test('balances aggregate base units before rounding and distinguish empty from unavailable', async () => {
  mockAccounts(devnet.mints.usdc, ['5000', '5000']);
  expect(await readBalance(owner, 'usdc', signal, devnet)).toBe('0.01 vUSDC');
  fetchSpy!.mockRestore();
  mockAccounts(devnet.mints.usdc, []);
  expect(await readBalance(owner, 'usdc', signal, devnet)).toBe('0.00 vUSDC');
  fetchSpy!.mockResolvedValue(Response.json({ error: { code: -32603, message: 'Unavailable' } }));
  await expect(readBalance(owner, 'usdc', signal, devnet)).rejects.toThrow('No token data');
});

test('RPC accounts must match the selected mint, wallet, decimals, and integer-string amounts', async () => {
  for (const [mint, wallet, decimals, amount] of [
    [mainnet.mints.usdc, owner, 6, '20000000'],
    [devnet.mints.usdc, mainnet.mints.usdc, 6, '20000000'],
    [devnet.mints.usdc, owner, 9, '20000000'],
    [devnet.mints.usdc, owner, 6, 20000000],
    [devnet.mints.usdc, owner, 6, '-1'],
  ] as const) {
    fetchSpy?.mockRestore();
    mockAccounts(mint, [amount], wallet, decimals);
    await expect(readBalance(owner, 'usdc', signal, devnet)).rejects.toThrow('Invalid token account');
  }
});

test('small values remain visible and large amounts retain integer precision', () => {
  expect(formatBalance('usdc', 1n, devnet)).toBe('<0.01 vUSDC');
  expect(formatBalance('usdc', 1n, mainnet)).toBe('<$0.01');
  expect(formatBalance('usdc', 12345678901234567890000n, devnet)).toBe('12,345,678,901,234,567.89 vUSDC');
});
