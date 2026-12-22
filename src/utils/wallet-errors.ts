/** MWA exposes both protocol codes and legacy Android exception strings. */
export function isWalletCancellation(cause: unknown): boolean {
  if (!cause || typeof cause !== 'object') return false;
  const error = cause as { code?: string | number; message?: string; name?: string };
  return error.code === 4001 || error.code === '4001' ||
    error.code === -1 || error.code === -3 || error.code === '-1' || error.code === '-3' ||
    error.code === 'ERROR_AUTHORIZATION_FAILED' || error.code === 'ERROR_NOT_SIGNED' ||
    error.code === 'ERROR_ASSOCIATION_CANCELLED' ||
    /\bcancellation[\s_]*exception\b/i.test(`${error.name ?? ''} ${error.code ?? ''} ${error.message ?? ''}`) ||
    /(?:user (?:cancelled|canceled|rejected|declined)|(?:cancelled|canceled|rejected|declined) by (?:the )?user|local association cancelled|authorization request (?:cancelled|canceled|declined))/i.test(`${error.code ?? ''} ${error.message ?? ''}`);
}

export function walletConnectionError(cause: unknown): string {
  if (isWalletCancellation(cause)) return '';
  const error = cause as { code?: string | number; message?: string } | undefined;
  const detail = `${error?.code ?? ''} ${error?.message ?? ''}`;
  if (/ERROR_WALLET_NOT_FOUND/.test(detail)) return 'Set up Seed Vault Wallet or another compatible wallet on your device.';
  if (/timeout|timed out/i.test(detail)) return 'Wallet timed out. Tap Connect wallet to retry.';
  return error?.message ? `Could not connect wallet: ${error.message.slice(0, 180)}` : 'Could not connect wallet. Try again.';
}
