import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { getAddressEncoder } from '@solana/kit';
import { ADMIN, MINT, PROGRAM, TOKEN, discriminator, root } from './init-devnet';
import { decodeRound, decodeTicket, decodeTokens, verifyPayout, verifySettlement } from './roll-state';

test('settlement requires the player debit, payout, both allocations, and exact reserve change', () => {
  const before = { player: 20_000_000n, vault: 100_000_000n, owner: 0n, lottery: 0n };
  const after = { player: 19_450_000n, vault: 100_150_000n, owner: 200_000n, lottery: 200_000n };
  expect(() => verifySettlement(before, after, 450_000n)).not.toThrow();
  for (const key of ['player', 'vault', 'owner', 'lottery'] as const) {
    expect(() => verifySettlement(before, { ...after, [key]: after[key] + 1n }, 450_000n)).toThrow();
  }
});

test('payout validation rejects wrong tiers, fractional cents, and out-of-range values', () => {
  for (const [tier, low, high] of [[0, 400_000n, 490_000n], [1, 500_000n, 640_000n], [2, 650_000n, 790_000n], [3, 800_000n, 950_000n]] as const) {
    expect(() => verifyPayout(tier, low)).not.toThrow();
    expect(() => verifyPayout(tier, high)).not.toThrow();
    expect(() => verifyPayout(tier, low - 10_000n)).toThrow();
    expect(() => verifyPayout(tier, high + 10_000n)).toThrow();
    expect(() => verifyPayout(tier, low + 1n)).toThrow();
  }
  expect(() => verifyPayout(4, 450_000n)).toThrow();
});

test('ticket decoder agrees with the built IDL field ordering and rejects another payer or nonce', () => {
  const idl = JSON.parse(readFileSync(root + 'target/idl/orbipull.json', 'utf8'));
  const schema = idl.types.find((t: { name: string }) => t.name === 'Ticket');
  const bytes: Buffer[] = [discriminator('account:Ticket')];
  const values: Record<string, unknown> = {
    round_id: 100n, entry: 7n, claimed: false, player: ADMIN, nonce: 99n,
    status: 2, odds_version: 1, paid: 1_000_000n, tier: 0,
    return_amount: 450_000n, randomness: Buffer.alloc(32, 42),
    requested_at: 1000n, settled_at: 1001n, bump: 254,
  };
  for (const field of schema.type.fields) {
    const value = values[field.name];
    if (field.type === 'pubkey') bytes.push(Buffer.from(getAddressEncoder().encode(value as typeof ADMIN)));
    else if (field.type === 'bool') bytes.push(Buffer.from([value ? 1 : 0]));
    else if (field.type === 'u8') bytes.push(Buffer.from([Number(value)]));
    else if (field.type === 'u64' || field.type === 'i64') {
      const data = Buffer.alloc(8);
      if (field.type === 'i64') data.writeBigInt64LE(value as bigint);
      else data.writeBigUInt64LE(value as bigint);
      bytes.push(data);
    } else if (field.type.array?.[0] === 'u8' && field.type.array[1] === 32) bytes.push(value as Buffer);
    else throw new Error('Unsupported IDL type');
  }
  const data = Buffer.concat(bytes);
  const account = { owner: PROGRAM, data: [data.toString('base64'), 'base64'] as const };
  const ticket = decodeTicket(account, ADMIN, 99n, 100n);
  expect(ticket).toMatchObject({ status: 2, entry: 7n, tier: 0, payout: 450_000n, requestedAt: 1000n, settledAt: 1001n });
  expect(() => decodeTicket(account, MINT, 99n, 100n)).toThrow();
  expect(() => decodeTicket(account, ADMIN, 100n, 100n)).toThrow();
  expect(() => decodeTicket(account, ADMIN, 99n, 101n)).toThrow();
  expect(() => decodeTicket({ ...account, owner: TOKEN }, ADMIN, 99n, 100n)).toThrow();
});

test('token and round decoders reject wrong token authority, mint, and round', () => {
  const data = Buffer.alloc(165);
  Buffer.from(getAddressEncoder().encode(MINT)).copy(data);
  Buffer.from(getAddressEncoder().encode(ADMIN)).copy(data, 32);
  data.writeBigUInt64LE(20_000_000n, 64);
  data[108] = 1;
  const account = { owner: TOKEN, data: [data.toString('base64'), 'base64'] as const };
  expect(decodeTokens(account, ADMIN)).toBe(20_000_000n);
  expect(() => decodeTokens(account, PROGRAM)).toThrow();
  data[0] ^= 1;
  expect(() => decodeTokens({ ...account, data: [data.toString('base64'), 'base64'] }, ADMIN)).toThrow();
  const round = Buffer.alloc(73);
  discriminator('account:Round').copy(round);
  round.writeBigInt64LE(100n, 8);
  round.writeBigUInt64LE(1n, 24);
  const roundAccount = { owner: PROGRAM, data: [round.toString('base64'), 'base64'] as const };
  expect(decodeRound(roundAccount, 100n).entries).toBe(1n);
  expect(() => decodeRound(roundAccount, 101n)).toThrow();
});
