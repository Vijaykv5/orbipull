import {
  AccountRole, address, appendTransactionMessageInstructions, compileTransaction,
  createSolanaRpc, createTransactionMessage, getAddressDecoder, getAddressEncoder,
  getBase64Decoder, getBase64Encoder, getBase64EncodedWireTransaction,
  getProgramDerivedAddress, getTransactionDecoder, setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash, signature,
  type Address, type Instruction,
} from '@solana/kit';
import bs58 from 'bs58';
import nacl from 'tweetnacl';
import abi from '../data/paid-abi.json';
import { plannedTiers } from '../data/distribution';
import { solanaNetwork } from './solana-network';

export const PAID_PROGRAM = address(abi.address);
const GAME_ADMIN = address('FAdZ19bQaJbTfBaRTzkE8Ke91bCSaqneLwBMPGSLkXtJ');
const VAULT = address('8bnUoEDdHhbRN3rwvwqu6HNAx6wnjKCuuC3R93L4e6n3');
const OWNER = address('AFjiXH18vTTJCiHm93DyP67CW9pkQSjYUDqiiT6B1Rxj');
const LOTTERY = address('3rTAh3Z7AA2BGBJbANMdfQqzNBEeNK7ehGZDnk56PK7L');
const MINT = address('6KX9DbdQrH1HYEaE7xfbf1S9ody29TxuUdjcuaN6qFr');
const TOKEN = address('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const SYSTEM = address('11111111111111111111111111111111');
const ATA = address('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');
const VRF = address('Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz');
const QUEUE = address('Cuj97ggrhhidhbu39TijNVqE74xvKJ69gDervRUXAxGh');
const CLOCK = address('SysvarC1ock11111111111111111111111111111111');
const GENESIS = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG';
export const paidRpc = createSolanaRpc(solanaNetwork.rpcUrl);
const enc = getAddressEncoder();
const dec = getAddressDecoder();
export const toBase64 = (bytes: Uint8Array) => getBase64Decoder().decode(bytes);
export const fromBase64 = (text: string) => getBase64Encoder().encode(text);
const equal = (a: ArrayLike<number>, b: ArrayLike<number>) => a.length === b.length && Array.from(a).every((v, i) => v === b[i]);
export const u64 = (value: bigint) => {
  const bytes = new Uint8Array(8);
  new DataView(bytes.buffer).setBigUint64(0, value, true);
  return bytes;
};
const concat = (a: ArrayLike<number>, b: ArrayLike<number>) => new Uint8Array([...Array.from(a), ...Array.from(b)]);
type ChainAccount = { owner: Address; data: readonly [string, string] } | null;

function accountData(account: ChainAccount, kind: string, length: number) {
  if (!account || account.owner !== PAID_PROGRAM) throw new Error('Contract account unavailable. Try again.');
  const data = Uint8Array.from(fromBase64(account.data[0]));
  const expected = abi.accounts.find((a) => a.name === kind)?.discriminator;
  if (data.length !== length || !expected || !equal(data.slice(0, 8), expected)) throw new Error('Contract account version is unsupported.');
  return { bytes: data, view: new DataView(data.buffer), key: (offset: number) => dec.decode(data.slice(offset, offset + 32)) };
}

export function decodePaidTicket(account: ChainAccount, player: string) {
  const { bytes, view, key } = accountData(account, 'Ticket', 133);
  if (key(25) !== player || bytes[66] !== 1 || view.getBigUint64(67, true) !== 1_000_000n || bytes[65] < 1 || bytes[65] > 4) {
    throw new Error('Ticket owner, payment, or odds version does not match.');
  }
  const tier = bytes[75];
  const payout = view.getBigUint64(76, true);
  const spec = plannedTiers[tier];
  if (bytes[65] === 2 && (!spec || payout < BigInt(spec.minCents) * 10_000n || payout > BigInt(spec.maxCents) * 10_000n || payout % 10_000n !== 0n)) {
    throw new Error('Contract returned an unsupported payout.');
  }
  return {
    player,
    nonce: String(view.getBigUint64(57, true)), status: bytes[65], tier,
    payout: String(payout), round: Number(view.getBigInt64(8, true)),
    entry: String(view.getBigUint64(16, true)), requestedAt: Number(view.getBigInt64(116, true)) * 1000,
    settledAt: Number(view.getBigInt64(124, true)) * 1000,
  };
}
export type PaidTicket = ReturnType<typeof decodePaidTicket> & { address: string };
export type PendingRoll = {
  nonce: string; ticket: string; round: number;
  wire?: string; signature?: string; lastValidBlockHeight?: string;
  walletSubmitted?: boolean;
};

export async function paidAccount(key: Address) {
  return (await paidRpc.getAccountInfo(key, { encoding: 'base64', commitment: 'confirmed' })
    .send({ abortSignal: AbortSignal.timeout(15_000) })).value;
}

async function assertDevnet() {
  if (solanaNetwork.name !== 'devnet') throw new Error('Paid mainnet rolls are not enabled.');
  if (await paidRpc.getGenesisHash().send() !== GENESIS) throw new Error('RPC network does not match devnet.');
}

export async function gameState() {
  await assertDevnet();
  const [game] = await getProgramDerivedAddress({ programAddress: PAID_PROGRAM, seeds: ['game'] });
  const { bytes, view, key } = accountData(await paidAccount(game), 'Game', 178);
  if (key(8) !== GAME_ADMIN || key(40) !== MINT || key(72) !== VAULT || key(104) !== OWNER || key(136) !== LOTTERY || bytes[177] > 1) {
    throw new Error('Game configuration does not match the verified devnet deployment.');
  }
  return { game, vault: VAULT, owner: OWNER, lottery: LOTTERY, mint: MINT, paused: bytes[177] === 1, locked: view.getBigUint64(168, true) };
}

export async function chainRound(id?: number) {
  const clock = await paidAccount(CLOCK);
  if (!clock) throw new Error('Chain clock unavailable.');
  const data = Uint8Array.from(fromBase64(clock.data[0]));
  const now = Number(new DataView(data.buffer).getBigInt64(32, true)) * 1000;
  const roundId = id ?? Math.floor(now / 172_800_000);
  const [round] = await getProgramDerivedAddress({ programAddress: PAID_PROGRAM, seeds: ['round', u64(BigInt(roundId))] });
  const account = await paidAccount(round);
  if (!account) return { round, id: roundId, now, exists: false, entries: 0, pending: 0, phase: 0 };
  const { bytes, view } = accountData(account, 'Round', 73);
  if (Number(view.getBigInt64(8, true)) !== roundId) throw new Error('Unexpected lottery round.');
  return { round, id: roundId, now, exists: true, entries: Number(view.getBigUint64(24, true)), pending: Number(view.getBigUint64(16, true)), phase: bytes[32] };
}

export async function ticketAddress(player: string, nonce: string) {
  return (await getProgramDerivedAddress({
    programAddress: PAID_PROGRAM, seeds: ['ticket', enc.encode(address(player)), u64(BigInt(nonce))],
  }))[0];
}

export async function readPaidTicket(player: string, pending: PendingRoll): Promise<PaidTicket | undefined> {
  const key = await ticketAddress(player, pending.nonce);
  if (key !== pending.ticket) throw new Error('Pending ticket address does not match.');
  const data = await paidAccount(key);
  if (!data) return;
  const ticket = decodePaidTicket(data, player);
  if (ticket.nonce !== pending.nonce || ticket.round !== pending.round) throw new Error('Pending ticket does not match.');
  return { ...ticket, address: key };
}

export async function paidHistory(player: string) {
  await assertDevnet();
  const accounts = await paidRpc.getProgramAccounts(PAID_PROGRAM, {
    encoding: 'base64', commitment: 'confirmed',
    filters: [{ dataSize: 133n }, { memcmp: { offset: 25n, bytes: address(player), encoding: 'base58' } }],
  }).send({ abortSignal: AbortSignal.timeout(20_000) });
  return accounts.map(({ account, pubkey }) => ({ ...decodePaidTicket(account, player), address: pubkey }))
    .sort((a, b) => b.requestedAt - a.requestedAt || (BigInt(a.nonce) > BigInt(b.nonce) ? -1 : 1));
}

export async function preparePaidRoll(playerString: string, nonce: string) {
  const player = address(playerString);
  const config = await gameState();
  if (config.paused) throw new Error('Devnet game is paused. No payment requested.');
  const current = await chainRound();
  if (current.phase !== 0) throw new Error('Current lottery round is not open.');
  const ticket = await ticketAddress(player, nonce);
  if (await paidAccount(ticket)) throw new Error('This roll already exists. Resume it instead.');
  const [playerTokens] = await getProgramDerivedAddress({ programAddress: ATA, seeds: [enc.encode(player), enc.encode(TOKEN), enc.encode(MINT)] });
  const tokens = await paidAccount(playerTokens);
  if (!tokens || tokens.owner !== TOKEN) throw new Error('Fund this wallet with devnet vUSDC first.');
  const tokenData = Uint8Array.from(fromBase64(tokens.data[0]));
  if (tokenData.length !== 165 || dec.decode(tokenData.slice(0, 32)) !== MINT || dec.decode(tokenData.slice(32, 64)) !== player || tokenData[108] !== 1) throw new Error('Invalid player token account.');
  if (new DataView(tokenData.buffer).getBigUint64(64, true) < 1_000_000n) throw new Error('You need at least 1 vUSDC to roll.');
  if ((await paidRpc.getBalance(player, { commitment: 'confirmed' }).send()).value === 0n) {
    throw new Error('Add devnet SOL to this wallet for network fees and ticket rent, then retry.');
  }
  const [identity] = await getProgramDerivedAddress({ programAddress: PAID_PROGRAM, seeds: ['identity'] });
  const keys: Record<string, Address> = {
    payer: player, player, game: config.game, round: current.round, ticket,
    vault: VAULT, owner: OWNER, lottery: LOTTERY, player_tokens: playerTokens,
    mint: MINT, token_program: TOKEN, system_program: SYSTEM, oracle_queue: QUEUE,
    program_identity: identity, vrf_program: VRF, slot_hashes: address('SysvarS1otHashes111111111111111111111111111'),
  };
  const instruction = (name: string, args: Uint8Array): Instruction => {
    const spec = abi.instructions.find((i) => i.name === name)!;
    return {
      programAddress: PAID_PROGRAM, data: concat(spec.discriminator, args),
      accounts: spec.accounts.map((a) => {
        const key = keys[a.name];
        if (!key || ('address' in a && a.address !== key)) throw new Error('Unsupported contract instruction.');
        return { address: key, role: 'signer' in a && a.signer ? AccountRole.WRITABLE_SIGNER : 'writable' in a && a.writable ? AccountRole.WRITABLE : AccountRole.READONLY };
      }),
    };
  };
  const latest = await paidRpc.getLatestBlockhash({ commitment: 'confirmed' }).send();
  const message = appendTransactionMessageInstructions([
    ...(current.exists ? [] : [instruction('open_round', u64(BigInt(current.id)))]),
    instruction('roll', u64(BigInt(nonce))),
  ], setTransactionMessageLifetimeUsingBlockhash(latest.value,
    setTransactionMessageFeePayer(player, createTransactionMessage({ version: 0 }))));
  const wire = getBase64EncodedWireTransaction(compileTransaction(message));
  const simulation = await paidRpc.simulateTransaction(wire, { encoding: 'base64', commitment: 'confirmed', sigVerify: false }).send();
  if (simulation.value.err) {
    const details = JSON.stringify(simulation.value.err, (_, v) => typeof v === 'bigint' ? String(v) : v) + ' ' + (simulation.value.logs ?? []).join(' ');
    if (/insufficient.*(?:fund|lamport)|(?:fund|lamport).*insufficient|InsufficientFundsForRent|InsufficientFundsForFee|InvalidAccountForFee/i.test(details)) {
      throw new Error('Add devnet SOL to this wallet for network fees and ticket rent, then retry.');
    }
    console.warn('Devnet roll simulation failed:', details);
    throw new Error('Roll could not be simulated. Check devnet SOL, reserve funding, and game availability.');
  }
  return { nonce, ticket, round: current.id, wire, lastValidBlockHeight: String(latest.value.lastValidBlockHeight) };
}

export function verifyWalletTransaction(unsigned: string, signed: string, player: string) {
  const decoder = getTransactionDecoder();
  const original = decoder.decode(fromBase64(unsigned));
  const transaction = decoder.decode(fromBase64(signed));
  const sig = transaction.signatures[address(player)];
  if (!equal(original.messageBytes, transaction.messageBytes) || !sig || !nacl.sign.detached.verify(
    Uint8Array.from(transaction.messageBytes), Uint8Array.from(sig), Uint8Array.from(enc.encode(address(player))),
  )) throw new Error('Wallet did not sign the expected roll transaction.');
  return bs58.encode(Uint8Array.from(sig));
}

export async function submitPaidRoll(pending: PendingRoll) {
  if (!pending.wire || !pending.signature) throw new Error('Wallet approval required.');
  const { value } = await paidRpc.getSignatureStatuses([signature(pending.signature)], { searchTransactionHistory: true }).send();
  if (value[0]?.err) throw new Error('Roll transaction failed. Your token payment was not committed.');
  if (value[0]?.confirmationStatus === 'confirmed' || value[0]?.confirmationStatus === 'finalized') return;
  if (pending.lastValidBlockHeight && await paidRpc.getBlockHeight({ commitment: 'confirmed' }).send() > BigInt(pending.lastValidBlockHeight)) {
    throw new Error('Transaction expired. Check the saved ticket before requesting another roll.');
  }
  // The wallet already submitted this transaction. Its stored wire is unsigned.
  if (pending.walletSubmitted) return;
  await paidRpc.sendTransaction(getBase64EncodedWireTransaction(getTransactionDecoder().decode(fromBase64(pending.wire))), {
    encoding: 'base64', preflightCommitment: 'confirmed', maxRetries: 3n,
  }).send({ abortSignal: AbortSignal.timeout(20_000) });
}

export async function canRebuildPaidRoll(pending: PendingRoll) {
  if (!pending.signature) return true;
  const status = (await paidRpc.getSignatureStatuses([signature(pending.signature)], { searchTransactionHistory: true }).send()).value[0];
  if (status?.err) return true;
  if (status?.confirmationStatus === 'confirmed' || status?.confirmationStatus === 'finalized') return false;
  return !!pending.lastValidBlockHeight && await paidRpc.getBlockHeight({ commitment: 'confirmed' }).send() > BigInt(pending.lastValidBlockHeight);
}

export async function confirmedPayout(ticket: PaidTicket) {
  if (ticket.status !== 2) throw new Error('Randomness is still pending.');
  const signatures = await paidRpc.getSignaturesForAddress(address(ticket.address), { limit: 10, commitment: 'confirmed' }).send();
  for (const row of signatures) {
    if (row.err) continue;
    const tx = await paidRpc.getTransaction(row.signature, { encoding: 'json', commitment: 'confirmed', maxSupportedTransactionVersion: 0 }).send();
    if (!tx?.meta || tx.meta.err) continue;
    const keys = [...tx.transaction.message.accountKeys, ...(tx.meta.loadedAddresses?.writable ?? []), ...(tx.meta.loadedAddresses?.readonly ?? [])];
    const settleDiscriminator = [175, 42, 185, 87, 144, 131, 102, 212];
    const instructions = [...tx.transaction.message.instructions, ...(tx.meta.innerInstructions ?? []).flatMap((i) => i.instructions)];
    // Require a call to this program; token balance changes alone are insufficient evidence.
    if (!instructions.some((ix) => keys[ix.programIdIndex] === PAID_PROGRAM && equal(bs58.decode(ix.data).slice(0, 8), settleDiscriminator))) continue;
    const playerKey = tx.meta.postTokenBalances?.find((b) => b.mint === MINT && b.owner === ticket.player)?.accountIndex;
    const delta = (index: number) => {
      const pre = tx.meta!.preTokenBalances?.find((b) => b.accountIndex === index && b.mint === MINT);
      const post = tx.meta!.postTokenBalances?.find((b) => b.accountIndex === index && b.mint === MINT);
      return pre && post ? BigInt(post.uiTokenAmount.amount) - BigInt(pre.uiTokenAmount.amount) : undefined;
    };
    if (playerKey !== undefined && delta(playerKey) === BigInt(ticket.payout) && delta(keys.indexOf(OWNER)) === 200_000n &&
        delta(keys.indexOf(LOTTERY)) === 200_000n && delta(keys.indexOf(VAULT)) === -BigInt(ticket.payout) - 400_000n) return row.signature;
  }
  throw new Error('Settlement is confirmed; waiting for payout transaction indexing. Resume to check again.');
}
