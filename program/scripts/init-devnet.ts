import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import nacl from 'tweetnacl';
import {
  AccountRole, address, appendTransactionMessageInstructions,
  createKeyPairSignerFromBytes, createSolanaRpc, createTransactionMessage,
  getAddressDecoder, getAddressEncoder, getBase64EncodedWireTransaction,
  getProgramDerivedAddress, getSignatureFromTransaction,
  setTransactionMessageFeePayerSigner, setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  type Address, type Instruction, type InstructionWithSigners, type KeyPairSigner,
} from '@solana/kit';

// Deliberately fixed to this development deployment and mock mint.
const RPC = 'https://api.devnet.solana.com';
const GENESIS = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG';
const PROGRAM = address('6JfQ21ZbYu486rf7FNA1hekPMHcnKCgAoiJGE6TQzus4');
const MINT = address('6KX9DbdQrH1HYEaE7xfbf1S9ody29TxuUdjcuaN6qFr');
const ADMIN = address('FAdZ19bQaJbTfBaRTzkE8Ke91bCSaqneLwBMPGSLkXtJ');
const TOKEN = address('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const ATA = address('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');
const SYSTEM = address('11111111111111111111111111111111');
const RENT = address('SysvarRent111111111111111111111111111111111');
const LOADER = address('BPFLoaderUpgradeab1e11111111111111111111111');
const root = fileURLToPath(new URL('../', import.meta.url));
const rpc = createSolanaRpc(RPC);
const encodeAddress = getAddressEncoder();
const decodeAddress = getAddressDecoder();
const read = (account: Address) => rpc.getAccountInfo(account, {
  encoding: 'base64', commitment: 'confirmed',
}).send({ abortSignal: AbortSignal.timeout(20_000) }).then((response) => response.value);
const discriminator = (name: string) => createHash('sha256').update(name).digest().subarray(0, 8);
const readonly = (key: Address) => ({ address: key, role: AccountRole.READONLY });
const writable = (key: Address) => ({ address: key, role: AccountRole.WRITABLE });
const signerMeta = (signer: KeyPairSigner) => ({
  address: signer.address, role: AccountRole.WRITABLE_SIGNER as const, signer,
});

async function signer(name: string, create = false) {
  const path = root + 'keys/' + name + '.json';
  if (create && !existsSync(path)) {
    mkdirSync(root + 'keys', { recursive: true, mode: 0o700 });
    writeFileSync(path, JSON.stringify(Array.from(nacl.sign.keyPair().secretKey)), {
      mode: 0o600, flag: 'wx',
    });
  }
  const bytes: unknown = JSON.parse(readFileSync(path, 'utf8'));
  if (!Array.isArray(bytes) || bytes.length !== 64 ||
      !bytes.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)) {
    throw new Error('Invalid local keypair: ' + name);
  }
  return createKeyPairSignerFromBytes(new Uint8Array(bytes));
}

async function associated(owner: Address) {
  const [key] = await getProgramDerivedAddress({
    programAddress: ATA,
    seeds: [encodeAddress.encode(owner), encodeAddress.encode(TOKEN), encodeAddress.encode(MINT)],
  });
  return key;
}

// SPL Associated Token CreateIdempotent and Token MintToChecked wire formats.
function createAssociated(payer: KeyPairSigner, owner: Address, account: Address): Instruction & InstructionWithSigners {
  return {
    programAddress: ATA, data: new Uint8Array([1]),
    accounts: [signerMeta(payer), writable(account), readonly(owner), readonly(MINT), readonly(SYSTEM), readonly(TOKEN)],
  };
}

function mintTo(admin: KeyPairSigner, destination: Address, amount: bigint): Instruction & InstructionWithSigners {
  const data = Buffer.alloc(10);
  data[0] = 14; // MintToChecked
  data.writeBigUInt64LE(amount, 1);
  data[9] = 6;
  return {
    programAddress: TOKEN, data,
    accounts: [writable(MINT), writable(destination), signerMeta(admin)],
  };
}

async function tokenBalance(key: Address, authority: Address) {
  const account = await read(key);
  if (!account || account.owner !== TOKEN) throw new Error('Missing SPL token account: ' + key);
  const data = Buffer.from(account.data[0], 'base64');
  if (data.length !== 165 || data[108] !== 1 ||
      decodeAddress.decode(data.subarray(0, 32)) !== MINT ||
      decodeAddress.decode(data.subarray(32, 64)) !== authority) {
    throw new Error('Unexpected mint, authority, or state in token account: ' + key);
  }
  return data.readBigUInt64LE(64);
}

async function verifyGame(game: Address, bump: number, owner: Address) {
  const account = await read(game);
  if (!account) return false;
  const data = Buffer.from(account.data[0], 'base64');
  if (account.owner !== PROGRAM || data.length !== 178 ||
      !data.subarray(0, 8).equals(discriminator('account:Game'))) {
    throw new Error('Unexpected game account owner or layout. Stop and inspect the deployment.');
  }
  const at = (offset: number) => decodeAddress.decode(data.subarray(offset, offset + 32));
  if (at(8) !== ADMIN || at(40) !== MINT || at(104) !== owner ||
      data[176] !== bump || data[177] !== 1 || data.readBigUInt64LE(168) !== 0n) {
    throw new Error('Game configuration differs, is unpaused, or has pending obligations. No changes made.');
  }
  const vault = at(72);
  const lottery = at(136);
  if (new Set([vault, lottery, owner]).size !== 3) throw new Error('Overlapping token accounts');
  const reserve = await tokenBalance(vault, game);
  const pool = await tokenBalance(lottery, game);
  await tokenBalance(owner, ADMIN);
  console.log(JSON.stringify({
    network: 'devnet', program: PROGRAM, mint: MINT, game, admin: ADMIN,
    ownerTokens: owner, vault, lottery, paused: true,
    reserveBaseUnits: String(reserve), lotteryBaseUnits: String(pool),
  }, null, 2));
  return true;
}

async function main() {
  const mode = process.argv[2] ?? '--check';
  if (!['--check', '--simulate', '--execute'].includes(mode) || process.argv.length > 3) {
    throw new Error('Usage: bun run devnet:init [--check | --simulate | --execute]');
  }
  if (await rpc.getGenesisHash().send({ abortSignal: AbortSignal.timeout(20_000) }) !== GENESIS) {
    throw new Error('RPC is not Solana devnet. Refusing to continue.');
  }
  const program = await read(PROGRAM);
  if (!program?.executable || program.owner !== LOADER) throw new Error('Program is not deployed');
  const mint = await read(MINT);
  const mintData = mint && Buffer.from(mint.data[0], 'base64');
  if (!mint || mint.owner !== TOKEN || !mintData || mintData.length !== 82 ||
      mintData[44] !== 6 || mintData[45] !== 1 || mintData.readUInt32LE(0) !== 1 ||
      decodeAddress.decode(mintData.subarray(4, 36)) !== ADMIN) {
    throw new Error('Mint must be the six-decimal devnet mock token controlled by the devnet admin.');
  }
  const [game, bump] = await getProgramDerivedAddress({ programAddress: PROGRAM, seeds: ['game'] });
  const owner = await associated(ADMIN);
  if (await verifyGame(game, bump, owner)) {
    console.log('Game is already initialized. No transactions sent and no additional tokens minted.');
    return;
  }
  console.log('Program and mock mint verified. Game is not initialized:', game);
  if (mode === '--check') return;

  const admin = await signer('devnet-admin');
  if (admin.address !== ADMIN) throw new Error('Wrong devnet admin keypair');
  const vault = await signer('devnet-vault', true);
  const lottery = await signer('devnet-lottery', true);
  const player = await signer('devnet-player', true);
  const playerTokens = await associated(player.address);
  const idl = JSON.parse(readFileSync(root + 'target/idl/orbipull.json', 'utf8'));
  const initialize = idl.instructions.find((ix: { name: string }) => ix.name === 'initialize');
  const accountNames = ['admin', 'mint', 'game', 'vault', 'owner', 'lottery', 'token_program', 'system_program', 'rent'];
  if (idl.address !== PROGRAM || !initialize || initialize.args.length ||
      initialize.accounts.map((a: { name: string }) => a.name).join() !== accountNames.join() ||
      !Buffer.from(initialize.discriminator).equals(discriminator('global:initialize'))) {
    throw new Error('Local IDL differs from the expected initialize instruction. Rebuild and inspect.');
  }
  const fundPlayer = Buffer.alloc(12);
  fundPlayer.writeUInt32LE(2); // SystemProgram::Transfer
  fundPlayer.writeBigUInt64LE(50_000_000n, 4); // 0.05 devnet SOL
  const instructions: (Instruction & InstructionWithSigners)[] = [
    createAssociated(admin, ADMIN, owner),
    createAssociated(admin, player.address, playerTokens),
    {
      programAddress: PROGRAM, data: new Uint8Array(initialize.discriminator),
      accounts: [signerMeta(admin), readonly(MINT), writable(game), signerMeta(vault),
        readonly(owner), signerMeta(lottery), readonly(TOKEN), readonly(SYSTEM), readonly(RENT)],
    },
    mintTo(admin, vault.address, 100_000_000n), // 100 mock USDC reserve
    mintTo(admin, playerTokens, 20_000_000n), // 20 mock USDC for test rolls
    { programAddress: SYSTEM, data: fundPlayer, accounts: [signerMeta(admin), writable(player.address)] },
  ];
  const latest = await rpc.getLatestBlockhash({ commitment: 'confirmed' }).send();
  const message = appendTransactionMessageInstructions(instructions,
    setTransactionMessageLifetimeUsingBlockhash(latest.value,
      setTransactionMessageFeePayerSigner(admin, createTransactionMessage({ version: 0 }))));
  const transaction = await signTransactionMessageWithSigners(message);
  const wire = getBase64EncodedWireTransaction(transaction);
  const signature = getSignatureFromTransaction(transaction);
  const simulation = await rpc.simulateTransaction(wire, {
    encoding: 'base64', commitment: 'confirmed', sigVerify: true,
  }).send();
  if (simulation.value.err) {
    console.error(simulation.value.logs?.join('\n'));
    throw new Error('Initialization simulation failed: ' + JSON.stringify(simulation.value.err));
  }
  console.log('Simulation passed. Setup is one atomic transaction: 100 mock USDC reserve, 20 mock USDC + 0.05 devnet SOL to the test player.');
  console.log('Test player:', player.address);
  if (mode === '--simulate') {
    console.log('No transactions sent. Run bun run devnet:init --execute to initialize.');
    return;
  }
  // If a send times out, rerun: the game's unique PDA makes the entire setup execute at most once.
  console.log('Submitting:', signature);
  await rpc.sendTransaction(wire, {
    encoding: 'base64', preflightCommitment: 'confirmed', maxRetries: 3n,
  }).send({ abortSignal: AbortSignal.timeout(20_000) });
  for (let attempt = 0; attempt < 25; attempt++) {
    const { value } = await rpc.getSignatureStatuses([signature], { searchTransactionHistory: true }).send();
    if (value[0]?.err) throw new Error('Transaction failed: ' + JSON.stringify(value[0].err));
    if (['confirmed', 'finalized'].includes(value[0]?.confirmationStatus ?? '')) {
      if (!await verifyGame(game, bump, owner)) throw new Error('Confirmed game account not visible yet; rerun --check.');
      const balance = await tokenBalance(playerTokens, player.address);
      console.log('Test player token account:', playerTokens, 'Balance (base units):', String(balance));
      console.log('Initialized and funded. Rolls remain paused. Next: test the VRF roll flow.');
      return;
    }
    await Bun.sleep(1000);
  }
  throw new Error('Confirmation timed out. Rerun --check before retrying --execute. Signature: ' + signature);
}

export {
  RPC, GENESIS, PROGRAM, MINT, ADMIN, TOKEN, SYSTEM, LOADER,
  root, rpc, read, discriminator, readonly, writable, signerMeta, signer, associated,
};

if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Devnet setup failed');
    process.exitCode = 1;
  });
}
