import { expect, test } from 'bun:test';
import { countdown, decodeChainClock, estimateEpochEnd } from './chain-epoch';

test('Solana clock uses its onchain epoch and Unix timestamp rather than device time', () => {
  const storage = new Uint8Array(48);
  const bytes = storage.subarray(8);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  view.setBigInt64(8, 1_800_000_000n, true);
  view.setBigUint64(16, 1234n, true);
  view.setBigInt64(32, 1_800_001_000n, true);
  expect(decodeChainClock(bytes)).toEqual({ epoch: 1234, epochStart: 1_800_000_000_000, now: 1_800_001_000_000 });
  expect(() => decodeChainClock(new Uint8Array(32))).toThrow();
});

test('epoch countdown estimates remaining slots and waits for fresh chain data at zero', () => {
  const now = 1_800_001_000_000;
  const end = estimateEpochEnd(now, 100, 200, 500);
  expect(countdown(end, now)).toBe('00:00:50');
  expect(countdown(end, now + 50000)).toBe('00:00:00');
  expect(countdown(end, now + 60000)).toBe('00:00:00');
  expect(countdown(undefined, now)).toBe('--:--:--');
  expect(countdown(now + 172800000, now)).toBe('48:00:00');
  expect(() => estimateEpochEnd(now, 201, 200, 500)).toThrow();
  expect(() => estimateEpochEnd(now, 100, 200, 0)).toThrow();
});
