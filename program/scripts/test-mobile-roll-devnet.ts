import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { getTransactionDecoder, getBase64EncodedWireTransaction, signTransaction } from '@solana/kit';
import { root, signer } from './init-devnet';

async function main() {
  process.env.EXPO_PUBLIC_SOLANA_NETWORK = 'devnet';
  const client = await import('../../src/utils/paid-game');
  const player = await signer('devnet-player');
  const path = root + 'keys/mobile-roll.json';
  let pending: import('../../src/utils/paid-game').PendingRoll;
  if (existsSync(path)) {
    pending = JSON.parse(readFileSync(path, 'utf8'));
    console.log('Resuming mobile-client test; no new purchase.');
  } else {
    const prepared = await client.preparePaidRoll(player.address, String(Date.now()));
    const signed = await signTransaction([player.keyPair], getTransactionDecoder().decode(client.fromBase64(prepared.wire)));
    const wire = getBase64EncodedWireTransaction(signed);
    pending = { ...prepared, wire, signature: client.verifyWalletTransaction(prepared.wire, wire, player.address) };
    writeFileSync(path, JSON.stringify(pending), { flag: 'wx', mode: 0o600 });
  }
  if (!await client.readPaidTicket(player.address, pending)) await client.submitPaidRoll(pending);
  for (let i = 0; i < 60; i++) {
    const ticket = await client.readPaidTicket(player.address, pending);
    if (ticket?.status === 2) {
      const fulfillment = await client.confirmedPayout(ticket);
      const round = await client.chainRound(ticket.round);
      if (BigInt(ticket.entry) >= BigInt(round.entries)) throw new Error('Lottery entry missing');
      console.log(JSON.stringify({ passed: true, request: pending.signature, fulfillment, ticket, entries: round.entries }, null, 2));
      return;
    }
    console.log('Waiting for mobile-client ticket:', pending.ticket);
    await Bun.sleep(2000);
  }
  throw new Error('Still pending. Rerun to resume this same ticket.');
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
