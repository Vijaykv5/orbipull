import { expect, test } from 'bun:test';
import { RedisClient } from 'bun';
import bs58 from 'bs58';
import nacl from 'tweetnacl';
import { signInMessage } from '../shared/game';
import { database } from './db';
import { migrate } from './migrate';
import { createApi } from './api';
import { createCache } from './cache';

const rest = {
  UPSTASH_REDIS_REST_URL: 'https://example.upstash.io',
  UPSTASH_REDIS_REST_TOKEN: 'test-token',
};

test('Upstash sends authenticated commands and preserves serialized history', async () => {
  const page = JSON.stringify({ total: 1, tickets: [{ prize: 'Sapphire' }] });
  const commands: unknown[] = [];
  const cache = createCache(rest, async (url, options) => {
    expect(url).toBe(rest.UPSTASH_REDIS_REST_URL);
    expect(options.method).toBe('POST');
    expect(new Headers(options.headers).get('Authorization')).toBe('Bearer test-token');
    const args = JSON.parse(String(options.body));
    commands.push(args);
    return Response.json({ result: args[0] === 'GET' ? page : 'OK' });
  })!;
  await cache.set('key', page, 'EX', 120);
  expect(await cache.get('key')).toBe(page);
  expect(commands).toEqual([
    ['SET', 'key', page, 'EX', 120],
    ['GET', 'key'],
  ]);
});

test('Upstash cache misses, authentication errors and absent configuration', async () => {
  expect(createCache({})).toBeUndefined();
  const missing = createCache(rest, async () => Response.json({ result: null }))!;
  expect(await missing.get('key')).toBeNull();
  const denied = createCache(rest, async () => new Response(null, { status: 401 }))!;
  await expect(denied.get('key')).rejects.toThrow('Redis REST request failed');
});

test.skipIf(!process.env.TEST_DATABASE_URL)(
  'signed wallet draws, retry, history, cache, settlement and logout',
  async () => {
    const db = database(process.env.TEST_DATABASE_URL);
    const redis = process.env.TEST_REDIS_URL
      ? new RedisClient(process.env.TEST_REDIS_URL)
      : undefined;
    let api = createApi(db, redis);
    async function call(
      path: string,
      body?: object,
      token = '',
      status = 200,
      method = body ? 'POST' : 'GET',
    ) {
      const response = await api(
        new Request('http://localhost/' + path, {
          method,
          headers: { authorization: 'Bearer ' + token },
          body: JSON.stringify(body),
        }),
      );
      expect(response.status).toBe(status);
      return response.json();
    }
    async function login() {
      const keys = nacl.sign.keyPair();
      const address = bs58.encode(keys.publicKey);
      const { nonce } = await call('challenge', { address });
      const signature = bs58.encode(
        nacl.sign.detached(new TextEncoder().encode(signInMessage(address, nonce)), keys.secretKey),
      );
      await call(
        'session',
        { address, nonce, signature: bs58.encode(new Uint8Array(64)) },
        '',
        401,
      );
      const { token } = await call('session', { address, nonce, signature });
      await call('session', { address, nonce, signature }, '', 401);
      return { address, token };
    }
    try {
      await migrate(db);
      await migrate(db);
      await call('history', undefined, '', 401);
      const { address, token } = await login();
      const other = await login();
      const requestId = crypto.randomUUID();
      const rolls = await Promise.all(
        Array.from({ length: 6 }, () =>
          call('draws', { requestId, prize: 'fake', address: other.address }, token),
        ),
      );
      expect(rolls.every((t) => t.number === rolls[0].number && t.prize !== 'fake')).toBe(true);
      expect((await call('history', undefined, other.token)).total).toBe(0);
      const first = await call('history', undefined, token);
      expect(first.tickets).toEqual([rolls[0]]);
      expect(first.entries).toBe(1);
      if (redis) {
        const hit = await redis.get('orbipull:v2:' + address + ':' + first.drawStart + ':1:0:1');
        expect(JSON.parse(hit ?? 'null').tickets).toEqual(first.tickets);
      }
      expect((await call('history', undefined, token)).tickets).toEqual(first.tickets);
      await Promise.all(
        Array.from({ length: 5 }, () => call('draws', { requestId: crypto.randomUUID() }, token)),
      );
      const later = await call('history', undefined, token);
      expect(later.total).toBe(6);
      expect((await call('history?before=2', undefined, token)).tickets).toEqual(first.tickets);
      await db`UPDATE wallets SET created_at=created_at-interval '49 hours' WHERE address=${address}`;
      const settled = await call('history', undefined, token);
      expect(settled.entries).toBe(0);
      expect(later.tickets.map((t: { number: string }) => t.number)).toContain(settled.winner);
      const down = new RedisClient('redis://127.0.0.1:1', { maxRetries: 0, connectionTimeout: 50 });
      api = createApi(db, down);
      expect((await call('history', undefined, token)).winner).toBe(settled.winner);
      down.close();
      await call('session', undefined, token, 200, 'DELETE');
      await call('draws', { requestId }, token, 401);
    } finally {
      redis?.close();
      await db.close();
    }
  },
  20000,
);
