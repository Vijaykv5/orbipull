// A stable display label, with four trailing digits from the roll's random nonce.
// Lottery selection continues to use the actual onchain round and entry.
export function ticketNumber(round: number, nonce: string) {
  return String(round).slice(-4).padStart(4, '0') + (BigInt(nonce) % 10_000n).toString().padStart(4, '0');
}
