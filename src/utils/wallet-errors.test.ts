import { expect, test } from 'bun:test';
import { isWalletCancellation, walletConnectionError } from './wallet-errors';

test('dismissed wallet choosers and declined authorization/signing remain silent', () => {
  for (const error of [
    { code: 'Session not established: Local association cancelled by user' },
    { code: 'ERROR_ASSOCIATION_CANCELLED' }, { code: 4001 }, { code: '4001' },
    { code: -1, message: 'Authorization request declined' }, { code: -3 },
    new Error('User rejected the request'),
    new Error('java.util.concurrent.CancellationException'),
    new Error('Cancellation exception'),
    { code: 'java.util.concurrent.CancellationException' },
    { name: 'CancellationException', message: '' },
  ]) {
    expect(isWalletCancellation(error)).toBe(true);
    expect(walletConnectionError(error)).toBe('');
  }
});

test('timeouts, missing wallets, and actual submission failures are not swallowed', () => {
  for (const error of [
    { code: 'ERROR_SESSION_TIMEOUT' },
    { code: 'Timed out waiting for local association to be ready' },
    { code: 'ERROR_WALLET_NOT_FOUND' },
    { code: -4, message: 'Transaction simulation failed' },
    new Error('RPC unavailable'), undefined,
  ]) {
    expect(isWalletCancellation(error)).toBe(false);
    expect(walletConnectionError(error).length).toBeGreaterThan(0);
  }
  expect(walletConnectionError({ code: 'Timed out waiting for response' })).toContain('timed out');
});
