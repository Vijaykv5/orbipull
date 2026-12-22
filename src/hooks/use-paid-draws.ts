import AsyncStorage from '@react-native-async-storage/async-storage';
import { getRandomBytes } from 'expo-crypto';
import { AppState } from 'react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  PAID_PROGRAM, chainRound, confirmedPayout, gameState, paidHistory, ticketAddress,
  type PaidTicket, type PendingRoll,
} from '@/utils/paid-game';
import { solanaNetwork } from '@/utils/solana-network';
import { executePaidRoll, type RollStage } from '@/utils/roll-flow';
import { plannedTiers } from '@/data/distribution';
import type { Ticket } from '../../shared/game';
import { isWalletCancellation } from '@/utils/wallet-errors';
import { ticketNumber } from '@/utils/ticket-number';

export type RollResult = { tier: number; returnLabel: string; ticket: string; signature: string; revealId?: number };
export type PaidDisplayTicket = Ticket & { account: string; returnLabel: string; entry: string };
type Wallet = { address: string; sendTransaction(payload: string): Promise<string>; canSignTransactions: boolean; refresh(): void };
type Snapshot = { owner: string; tickets: PaidDisplayTicket[]; settled: PaidTicket[]; round: number; offset: number; entries: number; totalEntries: number; paused: boolean };
const label = (baseUnits: string) => (Number(baseUnits) / 1_000_000).toFixed(2) + ' USDC';
const keyFor = (owner: string) => `orbipull-paid:${solanaNetwork.name}:${PAID_PROGRAM}:${owner}`;
async function pendingFor(owner: string): Promise<PendingRoll | undefined> {
  const stored = await AsyncStorage.getItem(keyFor(owner));
  if (!stored) return;
  const pending = JSON.parse(stored) as PendingRoll;
  if (!/^\d{1,20}$/.test(pending.nonce) || !Number.isSafeInteger(pending.round) ||
      pending.ticket !== await ticketAddress(owner, pending.nonce)) throw new Error('Saved roll is invalid. Keep its data for recovery.');
  return pending;
}

export function usePaidDraws(wallet: Wallet) {
  const { address } = wallet;
  const walletRef = useRef(wallet);
  useEffect(() => { walletRef.current = wallet; }, [wallet]);
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [pendingOwner, setPendingOwner] = useState('');
  const [progress, setProgress] = useState<{ owner: string; text: string; phase: RollStage }>();
  const [result, setResult] = useState<{ owner: string; value: RollResult }>();
  const [initialRound] = useState(() => Math.floor(Date.now() / 172_800_000));
  const owner = useRef(address);
  const busy = useRef(false);
  const stage = useRef('Checking your saved roll');
  const current = snapshot?.owner === address ? snapshot : undefined;
  const refreshHistory = useCallback(async (_before?: number) => {
    if (!address || solanaNetwork.name !== 'devnet') return false;
    setLoading(true);
    try {
      const [tickets, round, config, pending] = await Promise.all([
        paidHistory(address), chainRound(), gameState(), pendingFor(address),
      ]);
      if (owner.current !== address) return false;
      const settled = tickets.filter((t) => t.status === 2);
      setSnapshot({
        owner: address, round: round.id, offset: round.now - Date.now(), settled,
        entries: settled.filter((t) => t.round === round.id).length, totalEntries: round.entries,
        paused: config.paused,
        tickets: settled.map((t, i) => ({
          account: t.address, number: ticketNumber(t.round, t.nonce),
          roll: settled.length - i, round: t.round, date: t.settledAt,
          prize: plannedTiers[t.tier].name, color: plannedTiers[t.tier].color,
          returnLabel: label(t.payout), entry: t.entry,
        })),
      });
      setPendingOwner(pending || tickets.some((t) => t.status === 1) ? address : '');
      return settled.length > 0;
    } catch (cause) {
      if (owner.current === address) setError(cause instanceof Error ? cause.message : 'Could not load onchain tickets.');
      return false;
    } finally {
      if (owner.current === address) setLoading(false);
    }
  }, [address]);
  useEffect(() => {
    owner.current = address;
    const timer = setTimeout(() => void refreshHistory(), 0);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshHistory();
    });
    return () => { clearTimeout(timer); listener.remove(); owner.current = ''; };
  }, [address, refreshHistory]);
  // Read the next global round when the current period ends.
  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => void refreshHistory(), Math.max(1000, (current.round + 1) * 172_800_000 - Date.now() - current.offset + 250));
    return () => clearTimeout(timer);
  }, [current, refreshHistory]);

  const record = useCallback(async (allowApproval = true): Promise<RollResult | undefined> => {
    if (!address || busy.current) return;
    busy.current = true;
    const update = (text: string, phase: RollStage) => {
      if (owner.current !== address) throw new Error('Wallet changed. Reconnect the original wallet to resume.');
      setProgress({ owner: address, text, phase });
      stage.current = text;
    };
    try {
      if (allowApproval) setError('');
      if (solanaNetwork.name !== 'devnet') return;
      const outcome = await executePaidRoll({
        player: address,
        nonce: () => String(new DataView(getRandomBytes(8).buffer).getBigUint64(0, true)),
        load: () => pendingFor(address),
        save: async (pending) => {
          await AsyncStorage.setItem(keyFor(address), JSON.stringify(pending));
          if (owner.current === address) setPendingOwner(address);
        },
        clear: () => AsyncStorage.removeItem(keyFor(address)),
        send: async (wire) => {
          if (!walletRef.current.canSignTransactions) throw new Error('Paid rolls require the Seeker Android development build.');
          return walletRef.current.sendTransaction(wire);
        },
        progress: update, allowApproval,
      });
      if (!outcome || owner.current !== address) return;
      const value = { tier: outcome.ticket.tier, returnLabel: label(outcome.ticket.payout), ticket: outcome.ticket.address, signature: outcome.signature, revealId: Date.now() };
      setPendingOwner('');
      setError('');
      // Recovery refreshes funds and history silently; a connection is not a new roll.
      if (allowApproval) setResult({ owner: address, value });
      walletRef.current.refresh();
      void refreshHistory();
      return value;
    } catch (cause) {
      if (isWalletCancellation(cause)) {
        if (owner.current === address) setError('');
        return;
      }
      const message = cause instanceof Error ? cause.message : 'Roll did not finish. Tap Resume roll to retry.';
      console.warn('Paid roll failed:', message);
      await AsyncStorage.setItem(keyFor(address) + ':error', JSON.stringify({ stage: stage.current, message })).catch(() => {});
      if (owner.current === address) setError(message);
    } finally {
      busy.current = false;
      if (owner.current === address) setProgress(undefined);
    }
  }, [address, refreshHistory]);
  useEffect(() => {
    if (!address || solanaNetwork.name !== 'devnet') return;
    // Recheck submitted tickets after wallet return/app restart; never open approval automatically.
    const resume = async () => {
      try {
        if (await pendingFor(address) && owner.current === address) void record(false);
      } catch (cause) {
        if (owner.current === address) setError(cause instanceof Error ? cause.message : 'Could not recover saved roll.');
      }
    };
    const timer = setTimeout(() => void resume(), 0);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void resume();
    });
    return () => { clearTimeout(timer); listener.remove(); };
  }, [address, record]);
  async function revealLastRoll() {
    const ticket = current?.settled[0];
    if (!ticket || busy.current) return;
    try {
      const signature = await confirmedPayout(ticket);
      if (owner.current !== address) return;
      setResult({ owner: address, value: { tier: ticket.tier, returnLabel: label(ticket.payout), ticket: ticket.address, signature, revealId: Date.now() } });
    } catch (cause) {
      if (owner.current === address) setError(cause instanceof Error ? cause.message : 'Could not verify the last return.');
    }
  }
  const enabled = solanaNetwork.name === 'devnet';
  return {
    record: () => record(true), refreshHistory, revealLastRoll, lastRollResult: result?.owner === address ? result.value : undefined, tickets: current?.tickets ?? [], total: current?.tickets.length ?? 0,
    round: current?.round ?? initialRound,
    drawStart: current ? current.round * 172_800_000 : 0,
    offset: current?.offset ?? 0, entries: current?.entries ?? 0,
    totalEntries: current?.totalEntries ?? 0, winner: undefined as string | null | undefined,
    storageError: address ? error : '', loading: !!address && loading,
    rollStatus: progress?.owner === address ? progress.text : '',
    rollMotion: progress?.owner === address ? progress.phase : undefined,
    hasPendingRoll: !!address && pendingOwner === address,
    rollDisabled: enabled ? (!wallet.canSignTransactions ? 'Use Android to roll' : !current ? 'Loading game…' : current.paused ? 'Game paused' : '') : 'Mainnet rolls unavailable',
  };
}
