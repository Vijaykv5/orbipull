import {
  canRebuildPaidRoll, confirmedPayout, paidHistory, preparePaidRoll,
  readPaidTicket, submitPaidRoll, type PaidTicket, type PendingRoll,
} from './paid-game';

type Client = {
  history(player: string): Promise<PaidTicket[]>;
  read(player: string, pending: PendingRoll): Promise<PaidTicket | undefined>;
  rebuild(pending: PendingRoll): Promise<boolean>;
  prepare(player: string, nonce: string): Promise<PendingRoll & { wire: string }>;
  submit(pending: PendingRoll): Promise<void>;
  proof(ticket: PaidTicket): Promise<string>;
};
const chain: Client = {
  history: paidHistory, read: readPaidTicket, rebuild: canRebuildPaidRoll,
  prepare: preparePaidRoll, submit: submitPaidRoll, proof: confirmedPayout,
};
export type RollStage = 'preparing' | 'approval' | 'submitted' | 'settling' | 'verifying';

type Options = {
  player: string;
  nonce(): string;
  load(): Promise<PendingRoll | undefined>;
  save(pending: PendingRoll): Promise<void>;
  clear(): Promise<void>;
  send(wire: string): Promise<string>;
  progress(message: string, stage: RollStage): void;
  allowApproval: boolean;
  wait?(): Promise<void>;
  attempts?: number;
};

/** Resume the same ticket across wallet cancellation, lost responses, and RPC delays. */
export async function executePaidRoll(options: Options, client: Client = chain) {
  const { player } = options;
  // Automatic recovery should not start a new machine presentation on connection.
  const progress = options.allowApproval ? options.progress : () => {};
  let pending = await options.load();
  if (!pending) {
    const unresolved = (await client.history(player)).find((t) => t.status === 1);
    if (unresolved) pending = { nonce: unresolved.nonce, ticket: unresolved.address, round: unresolved.round };
  }
  let ticket = pending && await client.read(player, pending);
  if (!ticket && !options.allowApproval && !pending?.signature) return;
  if (!ticket && pending?.signature && options.allowApproval && await client.rebuild(pending)) {
    pending = { nonce: pending.nonce, ticket: pending.ticket, round: pending.round };
  }
  if (!ticket && !pending?.signature) {
    if (!options.allowApproval) return;
    progress('Preparing a 1 USDC roll…', 'preparing');
    pending = await client.prepare(player, pending?.nonce ?? options.nonce());
    await options.save(pending);
    progress('Approve 1 USDC in your wallet…', 'approval');
    const submitted = await options.send(pending.wire!);
    pending = { ...pending, signature: submitted, walletSubmitted: true };
    await options.save(pending);
  }
  if (!pending) return;
  if (!ticket) {
    progress('Confirming your payment…', 'submitted');
    await client.submit(pending);
  }
  let lastProofError: unknown;
  for (let attempt = 0; attempt < (options.attempts ?? 60); attempt++) {
    progress('Waiting for MagicBlock…', 'settling');
    ticket = await client.read(player, pending);
    if (ticket?.status === 2) {
      progress('Verifying your return…', 'verifying');
      try {
        const signature = await client.proof(ticket);
        await options.clear();
        return { ticket, signature };
      } catch (error) {
        // A settled ticket may precede the RPC's transaction index. Never buy another roll.
        lastProofError = error;
      }
    } else if (ticket && ticket.status !== 1) {
      throw new Error('This ticket expired or was refunded. No new roll was charged.');
    }
    await (options.wait?.() ?? new Promise<void>((resolve) => setTimeout(resolve, 2000)));
  }
  if (lastProofError instanceof Error) throw lastProofError;
  throw new Error('Randomness is still pending. Tap Resume roll to check again without another payment.');
}
