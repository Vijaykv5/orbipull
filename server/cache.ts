import { RedisClient } from 'bun';

export interface HistoryCache {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, expiry: 'EX', seconds: number): Promise<unknown>;
}

type Transport = (url: string, options: RequestInit) => Promise<Response>;

export function createCache(
  env: Record<string, string | undefined>,
  send: Transport = fetch,
): HistoryCache | undefined {
  const url = env.UPSTASH_REDIS_REST_URL?.trim();
  const token = env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) {
    if (url || token) console.warn('Upstash REST configuration incomplete. Skipping REST cache.');
    return env.REDIS_URL
      ? new RedisClient(env.REDIS_URL, { connectionTimeout: 500, maxRetries: 1 })
      : undefined;
  }

  if (new URL(url).protocol !== 'https:') throw new Error('Upstash requires an HTTPS URL');
  async function command(...args: (string | number)[]): Promise<string | null> {
    const response = await send(url!, {
      method: 'POST',
      redirect: 'error',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(1500),
    });
    if (!response.ok) throw new Error('Redis REST request failed');
    const data = await response.json();
    if (data.error || (data.result !== null && typeof data.result !== 'string'))
      throw new Error('Invalid Redis REST response');
    return data.result;
  }
  return {
    get: (key) => command('GET', key),
    set: (key, value, expiry, seconds) => command('SET', key, value, expiry, seconds),
  };
}
