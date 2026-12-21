import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import bs58 from 'bs58';
import {
  address, appendTransactionMessageInstructions, createTransactionMessage,
  getAddressEncoder, getBase64EncodedWireTransaction, getProgramDerivedAddress,
  getSignatureFromTransaction, setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash, signTransactionMessageWithSigners,
  signature as parseSignature,
  type Address, type Instruction, type InstructionWithSigners,
} from '@solana/kit';
import {
  ADMIN, GENESIS, LOADER, MINT, PROGRAM, SYSTEM, TOKEN,
  associated, discriminator, read, readonly, root, rpc, signer, signerMeta, writable,
} from './init-devnet';
import {
  decodeGame, decodeRound, decodeTicket, decodeTokens, verifyPayout, verifySettlement,
  type Balances,
} from './roll-state';

const QUEUE = address('Cuj97ggrhhidhbu39TijNVqE74xvKJ69gDervRUXAxGh');
const VRF = address('Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz');
const CLOCK = address('SysvarC1ock11111111111111111111111111111111');
const SLOT_HASHES = address('SysvarS1otHashes111111111111111111111111111');
const JOURNAL = root + 'keys/devnet-roll.json';
const PERIOD = 172_800n;
const encode = getAddressEncoder();
const json = (value: unknown) => JSON.stringify(value, (_, v) => typeof v === 'bigint' ? String(v) : v, 2);
type Journal = {
  version: 1; program: string; mint: string; player: string;
  nonce: string; roundId: string; ticket: string; signature: string;
  before: Record<keyof Balances, string>; entriesBefore: string;
};
type IdlAccount = { name: string; address?: string; signer?: boolean; writable?: boolean };

function i64(value: bigint) {
  const data = Buffer.alloc(8);
  data.writeBigInt64LE(value);
  return data;
}

async function main() {
  const mode = process.argv[2] ?? '--check';
  if (!['--check', '--simulate', '--execute'].includes(mode) || process.argv.length > 3) {
    throw new Error('Usage: bun run devnet:roll [--check | --simulate | --execute]');
  }
  if (await rpc.getGenesisHash().send() !== GENESIS) throw new Error('Refusing to run outside devnet');
  const program = await read(PROGRAM);
  if (!program?.executable || program.owner !== LOADER) throw new Error('Program is not deployed');
  const admin = await signer('devnet-admin');
  const player = await signer('devnet-player');
  if (admin.address !== ADMIN) throw new Error('Wrong admin keypair');
  const [game] = await getProgramDerivedAddress({ programAddress: PROGRAM, seeds: ['game'] });
  const playerTokens = await associated(player.address);
  const config = decodeGame(await read(game));
  if (!config.paused) throw new Error('Game must be paused before this test. No roll sent.');
  if (config.owner !== await associated(ADMIN)) throw new Error('Wrong owner token account');

  async function balances() {
    const { value } = await rpc.getMultipleAccounts(
      [playerTokens, config.vault, config.owner, config.lottery],
      { encoding: 'base64', commitment: 'confirmed' },
    ).send();
    return {
      player: decodeTokens(value[0], player.address), vault: decodeTokens(value[1], game),
      owner: decodeTokens(value[2], ADMIN), lottery: decodeTokens(value[3], game),
    };
  }

  let journal: Journal | undefined;
  if (existsSync(JOURNAL)) {
    journal = JSON.parse(readFileSync(JOURNAL, 'utf8')) as Journal;
    if (journal.version !== 1 || journal.program !== PROGRAM || journal.mint !== MINT || journal.player !== player.address) {
      throw new Error('Saved test roll belongs to another deployment or player');
    }
  }
  if (!journal && mode === '--check') {
    console.log('Devnet game verified and paused. No test roll submitted yet.');
    console.log('Player:', player.address, 'Token balances (base units):', json(await balances()));
    return;
  }

  if (!journal) {
    if (config.locked !== 0n) throw new Error('Existing obligations must settle before this isolated test');
    const queue = await read(QUEUE);
    const oracle = await read(VRF);
    if (!queue || queue.owner !== VRF || !oracle?.executable) throw new Error('MagicBlock devnet queue or VRF program unavailable');
    const clock = await read(CLOCK);
    if (!clock) throw new Error('Clock sysvar unavailable');
    const now = Buffer.from(clock.data[0], 'base64').readBigInt64LE(32);
    if (PERIOD - now % PERIOD < 60n) throw new Error('Too close to round boundary; retry in a minute');
    const roundId = now / PERIOD;
    const [round] = await getProgramDerivedAddress({ programAddress: PROGRAM, seeds: ['round', i64(roundId)] });
    const roundAccount = await read(round);
    const roundState = decodeRound(roundAccount, roundId);
    if (roundState.pending !== 0n || roundState.phase !== 0) throw new Error('Round is not ready for an isolated test');
    // Persist this nonce before sending; subsequent executions resume this ticket, never purchase a second roll.
    const nonce = BigInt(Date.now());
    const [ticket] = await getProgramDerivedAddress({
      programAddress: PROGRAM, seeds: ['ticket', encode.encode(player.address), i64(nonce)],
    });
    const [identity] = await getProgramDerivedAddress({ programAddress: PROGRAM, seeds: ['identity'] });
    const idl = JSON.parse(readFileSync(root + 'target/idl/orbipull.json', 'utf8'));
    if (idl.address !== PROGRAM) throw new Error('Wrong local IDL');
    const accounts: Record<string, Address> = {
      admin: ADMIN, player: player.address, payer: player.address, game, ticket, round,
      vault: config.vault, player_tokens: playerTokens, owner: config.owner, lottery: config.lottery,
      mint: MINT, token_program: TOKEN, system_program: SYSTEM,
      oracle_queue: QUEUE, program_identity: identity, vrf_program: VRF, slot_hashes: SLOT_HASHES,
    };
    function instruction(name: string, args = Buffer.alloc(0)): Instruction & InstructionWithSigners {
      const spec = idl.instructions.find((ix: { name: string }) => ix.name === name);
      if (!spec || !Buffer.from(spec.discriminator).equals(discriminator('global:' + name))) throw new Error('Wrong IDL instruction: ' + name);
      return {
        programAddress: PROGRAM,
        data: Buffer.concat([Buffer.from(spec.discriminator), args]),
        accounts: spec.accounts.map((a: IdlAccount) => {
          const key = accounts[a.name];
          if (!key || (a.address && a.address !== key)) throw new Error('Unexpected IDL account: ' + a.name);
          if (a.signer) {
            if (key !== ADMIN && key !== player.address) throw new Error('Unexpected signer');
            return signerMeta(key === ADMIN ? admin : player);
          }
          return a.writable ? writable(key) : readonly(key);
        }),
      };
    }
    const before = await balances();
    if (before.player < 1_000_000n || before.vault < 350_000n) throw new Error('Insufficient mock USDC for test');
    const instructions = [
      ...(roundAccount ? [] : [instruction('open_round', i64(roundId))]),
      instruction('set_paused', Buffer.from([0])),
      instruction('roll', i64(nonce)),
      instruction('set_paused', Buffer.from([1])),
    ];
    const latest = await rpc.getLatestBlockhash({ commitment: 'confirmed' }).send();
    const message = appendTransactionMessageInstructions(instructions,
      setTransactionMessageLifetimeUsingBlockhash(latest.value,
        setTransactionMessageFeePayerSigner(player, createTransactionMessage({ version: 0 }))));
    const transaction = await signTransactionMessageWithSigners(message);
    const wire = getBase64EncodedWireTransaction(transaction);
    const simulation = await rpc.simulateTransaction(wire, {
      encoding: 'base64', commitment: 'confirmed', sigVerify: true,
    }).send();
    if (simulation.value.err) {
      console.error(simulation.value.logs?.join('\n'));
      throw new Error('Roll simulation failed: ' + json(simulation.value.err));
    }
    console.log('Simulation passed. One 1-mock-USDC roll; game is paused again atomically.');
    if (mode === '--simulate') return;
    journal = {
      version: 1, program: PROGRAM, mint: MINT, player: player.address,
      nonce: String(nonce), roundId: String(roundId), ticket,
      signature: getSignatureFromTransaction(transaction), entriesBefore: String(roundState.entries),
      before: Object.fromEntries(Object.entries(before).map(([k, v]) => [k, String(v)])) as Journal['before'],
    };
    writeFileSync(JOURNAL, json(journal), { mode: 0o600, flag: 'wx' });
    console.log('Submitting roll:', journal.signature);
    await rpc.sendTransaction(wire, {
      encoding: 'base64', preflightCommitment: 'confirmed', maxRetries: 3n,
    }).send({ abortSignal: AbortSignal.timeout(20_000) });
  } else {
    console.log('Resuming saved test roll; no new payment:', journal.signature);
  }

  const nonce = BigInt(journal.nonce);
  const roundId = BigInt(journal.roundId);
  const [ticket] = await getProgramDerivedAddress({
    programAddress: PROGRAM, seeds: ['ticket', encode.encode(player.address), i64(nonce)],
  });
  if (ticket !== journal.ticket) throw new Error('Saved ticket PDA mismatch');
  const [round] = await getProgramDerivedAddress({ programAddress: PROGRAM, seeds: ['round', i64(roundId)] });
  const before = Object.fromEntries(Object.entries(journal.before).map(([k, v]) => [k, BigInt(v)])) as Balances;
  for (let attempt = 0; attempt < (mode === '--check' ? 1 : 60); attempt++) {
    const account = await read(ticket);
    if (account) {
      const result = decodeTicket(account, player.address, nonce, roundId);
      const currentGame = decodeGame(await read(game));
      if (!currentGame.paused) throw new Error('Game unexpectedly unpaused');
      if (result.status === 2) {
        verifyPayout(result.tier, result.payout);
        if (result.claimed || result.settledAt < result.requestedAt) throw new Error('Unexpected settled ticket state');
        verifySettlement(before, await balances(), result.payout);
        const state = decodeRound(await read(round), roundId);
        if (currentGame.locked !== 0n || state.pending !== 0n ||
            state.entries !== BigInt(journal.entriesBefore) + 1n || result.entry !== BigInt(journal.entriesBefore)) {
          throw new Error('Reserve release or lottery entry accounting differs from this isolated roll');
        }
        // Independently verify the request transaction actually debited one mock USDC.
        const request = await rpc.getTransaction(parseSignature(journal.signature), {
          encoding: 'json', commitment: 'confirmed', maxSupportedTransactionVersion: 0,
        }).send();
        if (!request?.meta || request.meta.err) throw new Error('Confirmed request transaction not available');
        const index = request.transaction.message.accountKeys.findIndex((key) => key === playerTokens);
        const pre = request.meta.preTokenBalances?.find((b) => b.accountIndex === index);
        const post = request.meta.postTokenBalances?.find((b) => b.accountIndex === index);
        if (!pre || !post || pre.mint !== MINT || post.mint !== MINT ||
            BigInt(pre.uiTokenAmount.amount) - BigInt(post.uiTokenAmount.amount) !== 1_000_000n) {
          throw new Error('Request transaction does not prove the 1-mock-USDC debit');
        }
        const recent = await rpc.getSignaturesForAddress(ticket, { limit: 10, commitment: 'confirmed' }).send();
        let fulfillmentSignature: string | undefined;
        for (const candidate of recent) {
          if (candidate.signature === journal.signature || candidate.err) continue;
          const fulfilled = await rpc.getTransaction(candidate.signature, {
            encoding: 'json', commitment: 'confirmed', maxSupportedTransactionVersion: 0,
          }).send();
          if (!fulfilled?.meta || fulfilled.meta.err) continue;
          const keys = [...fulfilled.transaction.message.accountKeys,
            ...(fulfilled.meta.loadedAddresses?.writable ?? []), ...(fulfilled.meta.loadedAddresses?.readonly ?? [])];
          const allInstructions = [...fulfilled.transaction.message.instructions,
            ...(fulfilled.meta.innerInstructions ?? []).flatMap((group) => group.instructions)];
          const settled = allInstructions.some((ix) => keys[ix.programIdIndex] === PROGRAM &&
            Buffer.from(bs58.decode(ix.data)).subarray(0, 8).equals(discriminator('global:settle')));
          if (!settled) continue;
          function delta(key: Address) {
            const index = keys.indexOf(key);
            const pre = fulfilled?.meta?.preTokenBalances?.find((b) => b.accountIndex === index);
            const post = fulfilled?.meta?.postTokenBalances?.find((b) => b.accountIndex === index);
            if (!pre || !post || pre.mint !== MINT || post.mint !== MINT) throw new Error('Missing settlement token metadata');
            return BigInt(post.uiTokenAmount.amount) - BigInt(pre.uiTokenAmount.amount);
          }
          if (delta(playerTokens) !== result.payout || delta(config.owner) !== 200_000n ||
              delta(config.lottery) !== 200_000n || delta(config.vault) !== -result.payout - 400_000n) {
            throw new Error('Fulfillment transaction does not prove all three promised transfers');
          }
          fulfillmentSignature = candidate.signature;
          break;
        }
        if (!fulfillmentSignature) throw new Error('Settlement state verified, but fulfillment transaction is not indexed yet. Rerun --check.');
        const receipt = {
          passed: true, network: 'devnet', signature: journal.signature, ticket, roundId,
          fulfillmentSignature,
          player: player.address, paidBaseUnits: 1_000_000n,
          tier: ['Spark', 'Orbit', 'Nova', 'Eclipse'][result.tier], returnBaseUnits: result.payout,
          ownerAllocationBaseUnits: 200_000n, lotteryAllocationBaseUnits: 200_000n,
          entry: result.entry, entries: state.entries, pending: state.pending,
          randomnessHex: result.randomness.toString('hex'), paused: true,
        };
        if (mode === '--execute') writeFileSync(root + 'devnet-roll-result.json', json(receipt) + '\n');
        console.log(json(receipt));
        return;
      }
      if (result.status !== 1) throw new Error('Ticket is expired/refunded rather than settled: ' + result.status);
      if (attempt % 5 === 0) console.log('Payment submitted; waiting for MagicBlock fulfillment. Ticket:', ticket);
    } else {
      const { value } = await rpc.getSignatureStatuses([parseSignature(journal.signature)], { searchTransactionHistory: true }).send();
      if (value[0]?.err) throw new Error('Saved request failed: ' + json(value[0].err) + '. No automatic second purchase.');
      if (attempt % 5 === 0) console.log('Waiting for request confirmation:', journal.signature);
    }
    if (mode === '--check') break;
    await Bun.sleep(2000);
  }
  throw new Error('Roll is not settled yet. Game remains paused. Rerun devnet:roll --execute to resume this ticket without paying again.');
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Devnet roll test failed');
    process.exitCode = 1;
  });
}
