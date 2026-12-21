import {
  appendTransactionMessageInstructions, createTransactionMessage, getBase64EncodedWireTransaction,
  getSignatureFromTransaction, setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash, signTransactionMessageWithSigners,
} from '@solana/kit';
import { ADMIN, GENESIS, PROGRAM, discriminator, rpc, signer, signerMeta, writable } from './init-devnet';

async function main() {
  process.env.EXPO_PUBLIC_SOLANA_NETWORK = 'devnet';
  const { gameState } = await import('../../src/utils/paid-game');
  const mode = process.argv[2] ?? '--check';
  if (!['--pause', '--unpause', '--check'].includes(mode)) throw new Error('Use --pause, --unpause, or --check');
  if (await rpc.getGenesisHash().send() !== GENESIS) throw new Error('Expected devnet');
  const game = await gameState();
  console.log('Devnet game paused:', game.paused);
  if (mode === '--check' || game.paused === (mode === '--pause')) return;
  const admin = await signer('devnet-admin');
  if (admin.address !== ADMIN) throw new Error('Wrong devnet admin');
  const latest = await rpc.getLatestBlockhash({ commitment: 'confirmed' }).send();
  const message = appendTransactionMessageInstructions([{
    programAddress: PROGRAM,
    data: new Uint8Array([...discriminator('global:set_paused'), mode === '--pause' ? 1 : 0]),
    accounts: [signerMeta(admin), writable(game.game)],
  }], setTransactionMessageLifetimeUsingBlockhash(latest.value,
    setTransactionMessageFeePayerSigner(admin, createTransactionMessage({ version: 0 }))));
  const tx = await signTransactionMessageWithSigners(message);
  console.log('Submitting:', getSignatureFromTransaction(tx));
  await rpc.sendTransaction(getBase64EncodedWireTransaction(tx), { encoding: 'base64', preflightCommitment: 'confirmed' }).send();
  for (let i = 0; i < 20; i++) {
    if ((await gameState()).paused === (mode === '--pause')) {
      console.log('Confirmed devnet game paused:', mode === '--pause');
      return;
    }
    await Bun.sleep(1000);
  }
  throw new Error('Confirmation pending. Rerun --check.');
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
