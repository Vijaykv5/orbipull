import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, request } from '@/utils/game-api';
import { period, prizes, type History, type Ticket } from '../../shared/game';

type Snapshot = History & { owner: string; offset: number };
export function useDraws(address: string, token: string, expire: (token: string) => void) {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const owner = useRef('');
  const rolling = useRef(false);
  const current = snapshot?.owner === token ? snapshot : undefined;
  const refreshHistory = useCallback(
    async (before?: number) => {
      if (!token) return;
      setLoading(true);
      try {
        const page = await request<History>(
          '/history' + (before ? '?before=' + before : ''),
          token,
        );
        if (owner.current !== token) return;
        setSnapshot((old) => {
          if (old?.owner === token && old.total > page.total) return old;
          const tickets =
            old?.owner === token
              ? [
                  ...new Map([...page.tickets, ...old.tickets].map((t) => [t.roll, t])).values(),
                ].sort((a, b) => b.roll - a.roll)
              : page.tickets;
          return { ...page, tickets, offset: page.now - Date.now(), owner: token };
        });
        setError('');
        return page.tickets.length > 0;
      } catch (e) {
        if (owner.current !== token) return;
        if (e instanceof ApiError && e.status === 401) expire(token);
        setError('Could not load tickets. Tap to retry.');
      } finally {
        if (owner.current === token) setLoading(false);
      }
    },
    [token, expire],
  );
  useEffect(() => {
    owner.current = token;
    const timer = setTimeout(() => void refreshHistory(), 0);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshHistory();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
      owner.current = '';
    };
  }, [token, refreshHistory]);
  const end = current ? current.drawStart + (current.round + 1) * period - current.offset : 0;
  useEffect(() => {
    if (!end) return;
    const timer = setTimeout(() => void refreshHistory(), Math.max(1000, end - Date.now() + 250));
    return () => clearTimeout(timer);
  }, [end, refreshHistory]);

  async function record() {
    if (!address || !token || rolling.current) return;
    rolling.current = true;
    const key = 'orbipull-pending:' + address;
    try {
      // Keep the same ID across timeouts and app restarts until the server confirms it.
      const requestId = (await AsyncStorage.getItem(key)) || randomUUID();
      await AsyncStorage.setItem(key, requestId);
      const ticket = await request<Ticket>('/draws', token, { requestId });
      await AsyncStorage.removeItem(key);
      if (owner.current !== token) return;
      const index = prizes.findIndex((p) => p.prize === ticket.prize && p.color === ticket.color);
      if (index < 0) throw new Error();
      setSnapshot((old) => {
        if (!old || old.owner !== token || old.total >= ticket.roll) return old;
        return {
          ...old,
          total: ticket.roll,
          entries: old.entries + 1,
          tickets: [ticket, ...old.tickets],
        };
      });
      void refreshHistory();
      return index;
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) expire(token);
      else if (owner.current === token) setError('Draw unconfirmed. Hold again to retry safely.');
    } finally {
      rolling.current = false;
    }
  }
  return {
    record,
    tickets: current?.tickets ?? [],
    total: current?.total ?? 0,
    entries: current?.entries ?? 0,
    drawStart: current?.drawStart ?? 0,
    offset: current?.offset ?? 0,
    winner: current?.winner,
    storageError: token ? error : '',
    loading: !!token && loading,
    refreshHistory,
  };
}
