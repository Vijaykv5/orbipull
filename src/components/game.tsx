import { useChainEpoch } from '@/hooks/use-chain-epoch';
import { ErrorToast } from './error-toast';
import { usePaidDraws } from '@/hooks/use-paid-draws';
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { useWallet } from '@/hooks/use-wallet';

function useGameState() {
  const wallet = useWallet();
  const epoch = useChainEpoch();
  const draws = usePaidDraws(wallet);
  const effect = useRef<AudioPlayer | null>(null);
  const audio = useRef<AudioPlayer | null>(null);
  const [muted, setMuted] = useState(false);
  useEffect(() => {
    const player = createAudioPlayer(require('../../assets/arcade.mp3'));
    const roll = createAudioPlayer(require('../../assets/capsule-roll.mp3'));
    effect.current = roll;
    audio.current = player;
    player.loop = true;
    player.volume = 0.35;
    if (Platform.OS !== 'web') player.play();
    return () => {
      audio.current = null;
      effect.current = null;
      roll.remove();
      player.remove();
    };
  }, []);

  function toggleMusic() {
    const player = audio.current;
    if (!player) return;
    player.muted = !muted;
    if (effect.current) effect.current.muted = !muted;
    if (muted) player.play();
    setMuted(!muted);
  }
  function soundRoll() {
    const player = effect.current;
    if (!player || muted) return;
    player
      .seekTo(0)
      .then(() => {
        if (effect.current === player) player.play();
      })
      .catch(() => {});
  }
  function unlockAudio() {
    const player = audio.current;
    if (Platform.OS === 'web' && player && !muted && !player.playing) player.play();
    return false;
  }
  return {
    ...epoch,
    soundRoll,
    wallet,
    ...draws,
    muted,
    toggleMusic,
    unlockAudio,
  };
}

const Game = createContext<ReturnType<typeof useGameState> | null>(null);
export function GameProvider({ children }: { children: ReactNode }) {
  const game = useGameState();
  return (
    <Game.Provider value={game}>
      <View style={{ flex: 1 }} onStartShouldSetResponderCapture={game.unlockAudio}>
        {children}
        <ErrorToast message={game.wallet.error || game.storageError || game.epochError} />
      </View>
    </Game.Provider>
  );
}
export function useGame() {
  const game = useContext(Game);
  if (!game) throw new Error('Missing GameProvider');
  return game;
}
