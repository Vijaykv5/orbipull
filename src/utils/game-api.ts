import bs58 from 'bs58';
import { signInMessage } from '../../shared/game';

const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '');
export class ApiError extends Error {
  constructor(
    message: string,
    public status = 0,
  ) {
    super(message);
  }
}
export async function request<T>(
  path: string,
  token = '',
  body?: object,
  method = body ? 'POST' : 'GET',
): Promise<T> {
  if (!base) throw new ApiError('Set EXPO_PUBLIC_API_URL to connect to the game server.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(base + path, {
      method,
      signal: controller.signal,
      headers: {
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok)
      throw new ApiError(
        response.status === 401
          ? 'Please reconnect your wallet.'
          : 'Game server unavailable. Try again.',
        response.status,
      );
    return await response.json();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('Cannot reach the game server. Try again.');
  } finally {
    clearTimeout(timeout);
  }
}
export async function challenge(address: string) {
  const { nonce } = await request<{ nonce: string }>('/challenge', '', { address });
  if (!/^[a-f0-9-]{36}$/.test(nonce)) throw new ApiError('Invalid login challenge.');
  return { nonce, message: new TextEncoder().encode(signInMessage(address, nonce)) };
}
export async function verify(address: string, nonce: string, signature: string) {
  const { token } = await request<{ token: string }>('/session', '', { address, nonce, signature });
  return { address, token };
}
export async function authenticate(
  address: string,
  sign: (message: Uint8Array) => Promise<Uint8Array>,
) {
  const { nonce, message } = await challenge(address);
  return verify(address, nonce, bs58.encode(await sign(message)));
}
