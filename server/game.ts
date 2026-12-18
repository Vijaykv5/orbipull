import type { SQL } from 'bun';
import type { HistoryCache } from './cache';
import { randomInt } from 'node:crypto';
import { period, prizes, type Ticket, type History } from '../shared/game';

type Row = {
  ticket: string;
  roll: number;
  round: number;
  drawn_at: Date;
  prize: string;
  color: string;
};
function ticket(row: Row): Ticket {
  return {
    number: String(row.ticket).padStart(8, '0'),
    roll: row.roll,
    round: row.round,
    date: row.drawn_at.getTime(),
    prize: row.prize,
    color: row.color,
  };
}

// Serialize writes and round settlement per wallet. Read the clock after obtaining the lock.
async function timeline(tx: SQL, address: string) {
  const [wallet] =
    await tx`SELECT created_at,roll_count FROM wallets WHERE address=${address} FOR UPDATE`;
  const [{ now }] = await tx`SELECT clock_timestamp() AS now`;
  const drawStart = wallet.created_at.getTime();
  return {
    drawStart,
    total: wallet.roll_count,
    now: now.getTime(),
    round: Math.floor((now.getTime() - drawStart) / period),
  };
}

export async function draw(db: SQL, address: string, requestId: string) {
  return db.begin(async (tx) => {
    const { total, round, now } = await timeline(tx, address);
    const [prior] =
      await tx`SELECT * FROM draws WHERE address=${address} AND request_id=${requestId}`;
    if (prior) return ticket(prior);
    const { color, prize } = prizes[randomInt(prizes.length)];
    const [row] = await tx`INSERT INTO draws(address,request_id,roll,round,drawn_at,color,prize)
      VALUES(${address},${requestId},${total + 1},${round},${new Date(now)},${color},${prize}) RETURNING *`;
    await tx`UPDATE wallets SET roll_count=roll_count+1 WHERE address=${address}`;
    return ticket(row);
  });
}

async function cached<T>(operation: () => Promise<T> | undefined) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation(),
      new Promise<undefined>((resolve) => {
        timeout = setTimeout(() => resolve(undefined), 200);
      }),
    ]);
  } catch {
    return undefined;
  } finally {
    clearTimeout(timeout);
  }
}

export async function history(
  db: SQL,
  redis: HistoryCache | undefined,
  session: { address: string; roll_count: number; created_at: Date; now: Date },
  before: number,
): Promise<History> {
  const { address } = session;
  const drawStart = session.created_at.getTime();
  const now = session.now.getTime();
  // Authorize in Postgres first. A new roll or round bypasses all older cached pages.
  const key = (total: number, round: number) =>
    ['orbipull:v2', address, drawStart, total, round, Math.min(before - 1, total)].join(':');
  const hit = await cached(() =>
    redis?.get(key(session.roll_count, Math.floor((now - drawStart) / period))),
  );
  if (hit) {
    try {
      const page = JSON.parse(hit);
      if (Array.isArray(page.tickets) && page.total === session.roll_count) return { ...page, now };
    } catch {
      /* Cache miss */
    }
  }
  const state = await db.begin(async (tx) => {
    const clock = await timeline(tx, address);
    // Settle every completed nonempty round, even after a long absence.
    const rounds = await tx`SELECT d.round,count(*)::int AS size FROM draws d
      WHERE address=${address} AND round<${clock.round}
        AND NOT EXISTS (SELECT 1 FROM round_results r WHERE r.address=d.address AND r.round=d.round)
      GROUP BY d.round`;
    for (const row of rounds) {
      await tx`INSERT INTO round_results(address,round,ticket)
        SELECT address,round,ticket FROM draws WHERE address=${address} AND round=${row.round}
        ORDER BY ticket OFFSET ${randomInt(row.size)} LIMIT 1`;
    }
    const [result] = await tx`SELECT
      (SELECT count(*)::int FROM draws WHERE address=${address} AND round=${clock.round}) AS entries,
      (SELECT ticket::text FROM round_results WHERE address=${address} AND round=${clock.round - 1}) AS winner`;
    return { ...clock, entries: result.entries, winner: result.winner?.padStart(8, '0') ?? null };
  });
  const end = Math.min(before - 1, state.total);
  const rows =
    await db`SELECT * FROM draws WHERE address=${address} AND roll<=${end} ORDER BY roll DESC LIMIT 50`;
  const tickets = rows.map(ticket);
  const page = { ...state, tickets };
  await cached(() => redis?.set(key(state.total, state.round), JSON.stringify(page), 'EX', 120));
  return page;
}
