import { address, createSolanaRpc, getBase64Encoder } from '@solana/kit';
import { solanaNetwork } from './solana-network';

const rpc = createSolanaRpc(solanaNetwork.rpcUrl);
export type ChainEpoch = { epoch: number; now: number; endsAt?: number; observedAt: number };

export function decodeChainClock(bytes: Uint8Array) {
  if (bytes.byteLength !== 40) throw new Error('Invalid Solana clock.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const epoch = Number(view.getBigUint64(16, true));
  const epochStart = Number(view.getBigInt64(8, true)) * 1000;
  const now = Number(view.getBigInt64(32, true)) * 1000;
  if (!Number.isSafeInteger(epoch) || !Number.isSafeInteger(now) || now <= 0 || epochStart > now) throw new Error('Invalid Solana clock.');
  return { epoch, epochStart, now };
}

export function estimateEpochEnd(now: number, slotIndex: number, slotsInEpoch: number, millisecondsPerSlot: number) {
  if (!Number.isSafeInteger(slotIndex) || !Number.isSafeInteger(slotsInEpoch) || slotIndex < 0 ||
      slotIndex >= slotsInEpoch || !Number.isFinite(millisecondsPerSlot) || millisecondsPerSlot <= 0) {
    throw new Error('Invalid Solana epoch progress.');
  }
  return now + (slotsInEpoch - slotIndex) * millisecondsPerSlot;
}

export function countdown(endsAt: number | undefined, now: number): string {
  if (endsAt === undefined) return '--:--:--';
  const seconds = Math.max(0, Math.ceil((endsAt - now) / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(n => String(n).padStart(2, '0')).join(':');
}

export async function readChainEpoch(signal: AbortSignal): Promise<ChainEpoch> {
  const [account, info, samples] = await Promise.all([
    rpc.getAccountInfo(address('SysvarC1ock11111111111111111111111111111111'), { encoding: 'base64', commitment: 'confirmed' }).send({ abortSignal: signal }),
    rpc.getEpochInfo({ commitment: 'confirmed' }).send({ abortSignal: signal }),
    rpc.getRecentPerformanceSamples(1).send({ abortSignal: signal }).catch(() => []),
  ]);
  if (!account.value) throw new Error('Solana clock unavailable.');
  const clock = decodeChainClock(Uint8Array.from(getBase64Encoder().encode(account.value.data[0])));
  if (clock.epoch !== Number(info.epoch)) throw new Error('Solana epoch changed. Refreshing the clock.');
  const slotIndex = Number(info.slotIndex), slots = Number(info.slotsInEpoch);
  const sample = samples[0];
  const slotDuration = sample && Number(sample.numSlots) > 0
    ? Number(sample.samplePeriodSecs) * 1000 / Number(sample.numSlots)
    : slotIndex > 0 ? (clock.now - clock.epochStart) / slotIndex : undefined;
  return {
    epoch: clock.epoch, now: clock.now, observedAt: performance.now(),
    endsAt: slotDuration ? estimateEpochEnd(clock.now, slotIndex, slots, slotDuration) : undefined,
  };
}
