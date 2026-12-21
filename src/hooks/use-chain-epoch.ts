import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { readChainEpoch, type ChainEpoch } from '@/utils/chain-epoch';

export function useChainEpoch() {
  const [epoch, setEpoch] = useState<ChainEpoch>();
  const [error, setError] = useState('');
  useEffect(() => {
    let disposed = false;
    let request: AbortController | undefined;
    async function refresh() {
      if (AppState.currentState !== 'active' || request) return;
      const controller = new AbortController();
      request = controller;
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        const next = await readChainEpoch(controller.signal);
        if (!disposed) { setEpoch(next); setError(''); }
      } catch {
        if (!disposed) setError('Could not refresh the draw timer. Retrying shortly.');
      } finally { clearTimeout(timeout); request = undefined; }
    }
    void refresh();
    const timer = setInterval(() => void refresh(), 30000);
    const listener = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
    return () => { disposed = true; clearInterval(timer); listener.remove(); request?.abort(); };
  }, []);
  return { epoch, epochError: error };
}
