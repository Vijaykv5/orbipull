import { expect, test } from 'bun:test';
import { executePaidRoll, type RollStage } from './roll-flow';
import type { PaidTicket, PendingRoll } from './paid-game';

function scenario() {
  let saved: PendingRoll | undefined;
  let ticket: PaidTicket | undefined;
  let sends = 0;
  let proofs = 0;
  let clears = 0;
  const stages: string[] = [];
  const prepared = { nonce: '99', ticket: 'ticket-99', round: 10404, wire: 'unsigned-wire', lastValidBlockHeight: '123' };
  const settled: PaidTicket = {
    player: 'wallet', address: 'ticket-99', nonce: '99', round: 10404,
    status: 2, tier: 2, payout: '750000', entry: '0', requestedAt: 1, settledAt: 2,
  };
  const options = {
    player: 'wallet', nonce: () => '99', allowApproval: true, attempts: 3,
    load: async () => saved,
    save: async (pending: PendingRoll) => { saved = pending; },
    clear: async () => { saved = undefined; clears++; },
    send: async () => { sends++; ticket = settled; return 'request-signature'; },
    progress: (stage: string) => { stages.push(stage); },
    wait: async () => {},
  };
  const client = {
    history: async () => ticket ? [ticket] : [],
    read: async () => ticket,
    rebuild: async () => false,
    prepare: async (_player: string, nonce: string) => ({ ...prepared, nonce }),
    submit: async (pending: PendingRoll) => {
      // Wallet-managed submissions must not be treated as a signed wire for RPC rebroadcast.
      expect(pending.walletSubmitted).toBe(true);
      expect(pending.signature).toBe('request-signature');
    },
    proof: async () => { proofs++; return 'fulfillment-signature'; },
  };
  return {
    options, client, prepared, settled, stages,
    save: (value: PendingRoll | undefined) => { saved = value; },
    ticket: (value: PaidTicket | undefined) => { ticket = value; },
    stats: () => ({ saved, sends, proofs, clears }),
  };
}

test('wallet approval submits once and proceeds to verified contract result', async () => {
  const s = scenario();
  const outcome = await executePaidRoll(s.options, s.client);
  expect(outcome).toEqual({ ticket: s.settled, signature: 'fulfillment-signature' });
  expect(s.stats()).toMatchObject({ sends: 1, clears: 1, saved: undefined });
  expect(s.stages).toContain('Confirming your payment…');
  expect(s.stages).toContain('Waiting for MagicBlock…');
  expect(s.stages).toContain('Verifying your return…');
});

test('the machine accelerates only after the wallet returns a submitted transaction', async () => {
  const s = scenario();
  const phases: RollStage[] = [];
  const outcome = await executePaidRoll({ ...s.options,
    progress: (_text, phase) => { phases.push(phase); },
    send: async () => {
      expect(phases).toEqual(['preparing', 'approval']);
      s.ticket(s.settled);
      return 'request-signature';
    },
  }, s.client);
  expect(phases).toEqual(['preparing', 'approval', 'submitted', 'settling', 'verifying']);
  expect(outcome?.ticket.tier).toBe(2);
});

test('a cancelled wallet request does not signal payment or trigger the fast-spin stage', async () => {
  const s = scenario();
  const phases: RollStage[] = [];
  await expect(executePaidRoll({ ...s.options,
    progress: (_text, phase) => { phases.push(phase); },
    send: async () => { throw new Error('User cancelled'); },
  }, s.client)).rejects.toThrow('User cancelled');
  expect(phases).toEqual(['preparing', 'approval']);
  expect(s.stats()).toMatchObject({ proofs: 0, clears: 0 });
  expect(s.stats().saved?.nonce).toBe('99');
});

test('lost wallet response is recovered from the same onchain ticket without paying again', async () => {
  const s = scenario();
  let calls = 0;
  const options = { ...s.options, send: async () => {
    calls++;
    s.ticket(s.settled); // Wallet sent successfully, but its response was lost.
    throw new Error('Wallet connection closed');
  } };
  await expect(executePaidRoll(options, s.client)).rejects.toThrow('Wallet connection closed');
  expect(s.stats().saved?.nonce).toBe('99');
  expect(await executePaidRoll({ ...options, allowApproval: false }, s.client)).toMatchObject({ ticket: s.settled });
  expect(calls).toBe(1);
});

test('foreground recovery never opens wallet approval for an unsigned request', async () => {
  const s = scenario();
  s.save(s.prepared);
  expect(await executePaidRoll({ ...s.options, allowApproval: false }, s.client)).toBeUndefined();
  expect(s.stats().sends).toBe(0);
  expect(s.stats().saved?.nonce).toBe('99');
});

test('background recovery refreshes a settled roll without signing or starting a new reveal', async () => {
  const s = scenario();
  s.save({ ...s.prepared, signature: 'request-signature', walletSubmitted: true });
  s.ticket(s.settled);
  expect(await executePaidRoll({ ...s.options, allowApproval: false }, s.client)).toMatchObject({ ticket: s.settled });
  expect(s.stats().sends).toBe(0);
  expect(s.stages).toEqual([]);
  expect(s.stats()).toMatchObject({ proofs: 1, clears: 1, saved: undefined });
});

test('delayed payout indexing retries the proof and preserves the purchase', async () => {
  const s = scenario();
  let attempts = 0;
  const client = { ...s.client, proof: async () => {
    if (++attempts < 3) throw new Error('Payout not indexed yet');
    return 'fulfillment-signature';
  } };
  expect(await executePaidRoll(s.options, client)).toMatchObject({ ticket: s.settled });
  expect(attempts).toBe(3);
  expect(s.stats().sends).toBe(1);
});

test('pending randomness times out without clearing the ticket or charging again', async () => {
  const s = scenario();
  s.save({ ...s.prepared, signature: 'request-signature', walletSubmitted: true });
  s.ticket({ ...s.settled, status: 1, payout: '0' });
  await expect(executePaidRoll(s.options, s.client)).rejects.toThrow('still pending');
  expect(s.stats()).toMatchObject({ sends: 0, clears: 0 });
  expect(s.stats().saved?.nonce).toBe('99');
});
