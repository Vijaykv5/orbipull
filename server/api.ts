import type { SQL } from 'bun';
import type { HistoryCache } from './cache';
import { randomBytes, createHash } from 'node:crypto';
import bs58 from 'bs58';
import nacl from 'tweetnacl';
import { signInMessage } from '../shared/game';
import { draw, history } from './game';

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
class Failure extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
function decode(value: string, size: number) {
  try {
    if (typeof value === 'string' && value.length <= 90) {
      const bytes = bs58.decode(value);
      if (bytes.length === size) return bytes;
    }
  } catch {}
  throw new Failure(400, 'Invalid wallet or signature');
}
export function createApi(db: SQL, redis?: HistoryCache, origin = process.env.WEB_ORIGIN) {
  const headers = {
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': origin || 'http://localhost:8081',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  };
  async function route(req: Request) {
    const url = new URL(req.url);
    const path = req.method + ' ' + url.pathname;
    if (path === 'GET /health') {
      await db`SELECT 1 FROM wallets LIMIT 1`;
      return { ok: true };
    }
    const body = req.method === 'POST' ? await req.json().catch(() => null) : {};
    if (!body || typeof body !== 'object' || Array.isArray(body))
      throw new Failure(400, 'Expected JSON');
    if (path === 'POST /challenge' || path === 'POST /session') {
      const { address, nonce, signature } = body;
      const key = decode(address, 32);
      if (path === 'POST /challenge') {
        await db`DELETE FROM login_challenges WHERE expires_at<=now()`;
        await db`DELETE FROM wallet_sessions WHERE expires_at<=now()`;
        const [challenge] =
          await db`INSERT INTO login_challenges(address) VALUES(${address}) RETURNING nonce`;
        return challenge;
      }
      if (
        typeof nonce !== 'string' ||
        !uuid.test(nonce) ||
        !nacl.sign.detached.verify(
          new TextEncoder().encode(signInMessage(address, nonce)),
          decode(signature, 64),
          key,
        )
      )
        throw new Failure(401, 'Invalid signature');
      const token = randomBytes(32).toString('hex');
      await db.begin(async (tx) => {
        const used =
          await tx`DELETE FROM login_challenges WHERE nonce=${nonce} AND address=${address} AND expires_at>now() RETURNING nonce`;
        if (!used.length) throw new Failure(401, 'Expired challenge');
        await tx`INSERT INTO wallets(address) VALUES(${address}) ON CONFLICT DO NOTHING`;
        await tx`INSERT INTO wallet_sessions(address,token_hash) VALUES(${address},${hash(token)})`;
      });
      return { token };
    }
    const bearer = req.headers.get('authorization')?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
    if (!bearer) throw new Failure(401, 'Sign in required');
    const digest = hash(bearer);
    const [session] =
      await db`SELECT address,created_at,roll_count,clock_timestamp() AS now FROM wallet_sessions JOIN wallets USING(address) WHERE token_hash=${digest} AND expires_at>now()`;
    if (!session) throw new Failure(401, 'Sign in required');
    if (path === 'DELETE /session') {
      await db`DELETE FROM wallet_sessions WHERE token_hash=${digest}`;
      return { ok: true };
    }
    if (path === 'POST /draws') {
      if (typeof body.requestId !== 'string' || !uuid.test(body.requestId))
        throw new Failure(400, 'Invalid request ID');
      return draw(db, session.address, body.requestId);
    }
    if (path === 'GET /history') {
      const before = Number(url.searchParams.get('before') ?? 2147483648);
      if (!Number.isInteger(before) || before < 1 || before > 2147483648)
        throw new Failure(400, 'Invalid cursor');
      return history(db, redis, session, before);
    }
    throw new Failure(404, 'Unknown route');
  }
  return async (req: Request) => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    try {
      return Response.json(await route(req), { headers });
    } catch (error) {
      if (error instanceof Failure)
        return Response.json({ error: error.message }, { status: error.status, headers });
      console.error('Game API request failed', (error as { code?: string }).code);
      return Response.json({ error: 'Game temporarily unavailable' }, { status: 503, headers });
    }
  };
}
