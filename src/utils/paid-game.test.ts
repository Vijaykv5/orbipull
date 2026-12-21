import { expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import {
  AccountRole, address, appendTransactionMessageInstructions, compileTransaction,
  createTransactionMessage, generateKeyPairSigner, getAddressEncoder,
  getBase64EncodedWireTransaction, setTransactionMessageFeePayer,
  signTransaction,
} from '@solana/kit';
import abi from '../data/paid-abi.json';
import bs58 from 'bs58';
import { PAID_PROGRAM, decodePaidTicket, ticketAddress, toBase64, verifyWalletTransaction } from './paid-game';

const player = 'ATq1RnpGTHgwEoNiGCR6eKHKPp9ekyWeqpPYqMbi9cFY';
function fixture(tier: number, payout: bigint) {
  const bytes = new Uint8Array(133);
  bytes.set(abi.accounts.find((a) => a.name === 'Ticket')!.discriminator);
  bytes.set(getAddressEncoder().encode(address(player)), 25);
  const view = new DataView(bytes.buffer);
  view.setBigInt64(8, 10404n, true);
  view.setBigUint64(57, 99n, true);
  bytes[65] = 2; bytes[66] = 1;
  view.setBigUint64(67, 1_000_000n, true);
  bytes[75] = tier;
  view.setBigUint64(76, payout, true);
  return { bytes, view, account: () => ({ owner: PAID_PROGRAM, data: [toBase64(bytes), 'base64'] as const }) };
}

test('contract results decode all four paid tiers without client-side selection', () => {
  for (const [tier, payout] of [[0, 450_000n], [1, 600_000n], [2, 750_000n], [3, 950_000n]] as const) {
    const f = fixture(tier, payout);
    expect(decodePaidTicket(f.account(), player)).toMatchObject({ tier, payout: String(payout), nonce: '99', round: 10404 });
  }
});

test('paid tickets reject wrong owner, odds, paid amount, tier range, or discriminator', () => {
  const f = fixture(2, 750_000n);
  expect(() => decodePaidTicket(f.account(), PAID_PROGRAM)).toThrow();
  f.bytes[66] = 2;
  expect(() => decodePaidTicket(f.account(), player)).toThrow();
  f.bytes[66] = 1;
  f.view.setBigUint64(67, 0n, true);
  expect(() => decodePaidTicket(f.account(), player)).toThrow();
  f.view.setBigUint64(67, 1_000_000n, true);
  f.view.setBigUint64(76, 950_000n, true);
  expect(() => decodePaidTicket(f.account(), player)).toThrow();
  f.view.setBigUint64(76, 750_000n, true);
  f.bytes[0] ^= 1;
  expect(() => decodePaidTicket(f.account(), player)).toThrow();
});

test('wallet response must sign exactly the prepared transaction for the connected account', async () => {
  const signer = await generateKeyPairSigner();
  const message = (value: number) => appendTransactionMessageInstructions([{
    programAddress: PAID_PROGRAM, data: new Uint8Array([value]),
    accounts: [{ address: signer.address, role: AccountRole.WRITABLE_SIGNER }],
  }], setTransactionMessageFeePayer(signer.address, createTransactionMessage({ version: 0 })));
  const unsigned = compileTransaction(message(1));
  const signed = await signTransaction([signer.keyPair], unsigned);
  const wire = getBase64EncodedWireTransaction(signed);
  expect(bs58.decode(verifyWalletTransaction(getBase64EncodedWireTransaction(unsigned), wire, signer.address))).toHaveLength(64);
  expect(() => verifyWalletTransaction(getBase64EncodedWireTransaction(compileTransaction(message(2))), wire, signer.address)).toThrow();
  expect(() => verifyWalletTransaction(getBase64EncodedWireTransaction(unsigned), wire, player)).toThrow();
  expect(() => verifyWalletTransaction(getBase64EncodedWireTransaction(unsigned), getBase64EncodedWireTransaction(unsigned), signer.address)).toThrow();
});

test('retries derive the same ticket PDA, isolated from another nonce or wallet', async () => {
  expect(await ticketAddress(player, '99')).toBe(await ticketAddress(player, '99'));
  expect(await ticketAddress(player, '99')).not.toBe(await ticketAddress(player, '100'));
  expect(await ticketAddress(player, '99')).not.toBe(await ticketAddress(PAID_PROGRAM, '99'));
});

test.skipIf(!existsSync('program/target/idl/orbipull.json'))('bundled ABI matches the built program', () => {
  const built = JSON.parse(readFileSync('program/target/idl/orbipull.json', 'utf8'));
  expect(abi.address).toBe(built.address);
  expect(abi.accounts).toEqual(built.accounts);
  for (const ix of abi.instructions) {
    const other = built.instructions.find((i: { name: string }) => i.name === ix.name);
    expect(ix.discriminator).toEqual(other.discriminator);
    expect(ix.accounts).toEqual(other.accounts.map((a: Record<string, unknown>) => Object.fromEntries(
      Object.entries(a).filter(([key]) => ['name', 'address', 'writable', 'signer'].includes(key)),
    )));
  }
});
