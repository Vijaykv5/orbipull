import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { useWallet } from '@/hooks/use-wallet';

type Ticket = { color: string; date: number };
const key = 'gacha-tickets-v1';

function useGameState() {
  const wallet = useWallet();
  const audio = useRef<AudioPlayer | null>(null);
  const [muted, setMuted] = useState(false);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    const player = createAudioPlayer(require('../../assets/arcade.mp3'));
    audio.current = player;
    player.loop = true;
    player.volume = 0.35;
    if (Platform.OS !== 'web') player.play();
    return () => {
      audio.current = null;
      player.remove();
    };
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((value) => {
        const saved = value ? JSON.parse(value) : [];
        if (!Array.isArray(saved)) throw new Error();
        setTickets((current) => [...current, ...saved]);
        setReady(true);
      })
      .catch(() => setStorageError(true));
  }, []);

  useEffect(() => {
    if (ready && tickets.length) {
      AsyncStorage.setItem(key, JSON.stringify(tickets)).catch(() => setStorageError(true));
    }
  }, [ready, tickets]);

  function toggleMusic() {
    const player = audio.current;
    if (!player) return;
    player.muted = !muted;
    if (muted) player.play();
    setMuted(!muted);
  }
  function record(color: string) {
    const date = Date.now();
    setTickets((current) => [{ color, date }, ...current]);
  }
  function unlockAudio() {
    const player = audio.current;
    if (Platform.OS === 'web' && player && !muted && !player.playing) player.play();
    return false;
  }
  return { wallet, tickets, record, storageError, muted, toggleMusic, unlockAudio };
}

const Game = createContext<ReturnType<typeof useGameState> | null>(null);
export function GameProvider({ children }: { children: ReactNode }) {
  const game = useGameState();
  return (
    <Game.Provider value={game}>
      <View style={{ flex: 1 }} onStartShouldSetResponderCapture={game.unlockAudio}>
        {children}
      </View>
    </Game.Provider>
  );
}
export function useGame() {
  const game = useContext(Game);
  if (!game) throw new Error('Missing GameProvider');
  return game;
}
