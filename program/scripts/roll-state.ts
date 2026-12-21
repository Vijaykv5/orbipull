import { getAddressDecoder, type Address } from '@solana/kit';
import { discriminator, PROGRAM, MINT, TOKEN, ADMIN } from './init-devnet';

export type ChainAccount = { owner: Address; data: readonly [string, string] } | null;
const decoder = getAddressDecoder();
function programData(account: ChainAccount, kind: string, size: number) {
  if (!account || account.owner !== PROGRAM) throw new Error('Missing or unexpected ' + kind + ' account');
  const data = Buffer.from(account.data[0], 'base64');
  if (data.length !== size || !data.subarray(0, 8).equals(discriminator('account:' + kind))) {
    throw new Error('Unexpected ' + kind + ' account layout');
  }
  return data;
}

export function decodeGame(account: ChainAccount) {
  const data = programData(account, 'Game', 178);
  const pubkey = (offset: number) => decoder.decode(data.subarray(offset, offset + 32));
  if (pubkey(8) !== ADMIN || pubkey(40) !== MINT || data[177] > 1) throw new Error('Unexpected game configuration');
  const result = {
    vault: pubkey(72), owner: pubkey(104), lottery: pubkey(136),
    locked: data.readBigUInt64LE(168), paused: data[177] === 1,
  };
  if (new Set([result.vault, result.owner, result.lottery]).size !== 3) throw new Error('Overlapping destinations');
  return result;
}

export function decodeRound(account: ChainAccount, id: bigint) {
  if (!account) return { pending: 0n, entries: 0n, phase: 0 };
  const data = programData(account, 'Round', 73);
  if (data.readBigInt64LE(8) !== id) throw new Error('Wrong round');
  return { pending: data.readBigUInt64LE(16), entries: data.readBigUInt64LE(24), phase: data[32] };
}

export function decodeTicket(account: ChainAccount, player: Address, nonce: bigint, roundId: bigint) {
  const data = programData(account, 'Ticket', 133);
  if (data.readBigInt64LE(8) !== roundId || data[24] > 1 ||
      decoder.decode(data.subarray(25, 57)) !== player || data.readBigUInt64LE(57) !== nonce ||
      data[66] !== 1 || data.readBigUInt64LE(67) !== 1_000_000n) {
    throw new Error('Ticket does not match this paid test roll');
  }
  return {
    entry: data.readBigUInt64LE(16), claimed: data[24] === 1,
    status: data[65], tier: data[75], payout: data.readBigUInt64LE(76),
    randomness: data.subarray(84, 116), requestedAt: data.readBigInt64LE(116),
    settledAt: data.readBigInt64LE(124),
  };
}

export function decodeTokens(account: ChainAccount, authority: Address) {
  if (!account || account.owner !== TOKEN) throw new Error('Missing token account');
  const data = Buffer.from(account.data[0], 'base64');
  if (data.length !== 165 || data[108] !== 1 ||
      decoder.decode(data.subarray(0, 32)) !== MINT ||
      decoder.decode(data.subarray(32, 64)) !== authority) {
    throw new Error('Wrong token mint, owner, or account state');
  }
  return data.readBigUInt64LE(64);
}

export function verifyPayout(tier: number, payout: bigint) {
  const ranges = [[40n, 49n], [50n, 64n], [65n, 79n], [80n, 95n]];
  const range = ranges[tier];
  if (!range || payout % 10_000n !== 0n || payout < range[0] * 10_000n || payout > range[1] * 10_000n) {
    throw new Error('Payout is outside the promised tier range');
  }
}

export type Balances = { player: bigint; vault: bigint; owner: bigint; lottery: bigint };
export function verifySettlement(before: Balances, after: Balances, payout: bigint) {
  if (after.player !== before.player - 1_000_000n + payout ||
      after.vault !== before.vault + 1_000_000n - payout - 400_000n ||
      after.owner !== before.owner + 200_000n || after.lottery !== before.lottery + 200_000n) {
    throw new Error('Token balance changes do not match payment and all three settlement transfers');
  }
}
