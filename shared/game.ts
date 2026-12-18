export const prizes = [
  { color: 'Sky blue', prize: 'Sapphire' },
  { color: 'Pearl', prize: 'Moonstone' },
  { color: 'Silver', prize: 'Star crystal' },
] as const;
export const period = 48 * 3600000;
export type Ticket = {
  number: string;
  roll: number;
  date: number;
  prize: string;
  color: string;
  round: number;
};
export type History = {
  tickets: Ticket[];
  total: number;
  drawStart: number;
  round: number;
  entries: number;
  winner: string | null;
  now: number;
};
export function signInMessage(address: string, nonce: string) {
  return `Sign in to Orbipull for game draws and ticket history. No transaction or transfer.\nWallet: ${address}\nNonce: ${nonce}`;
}
