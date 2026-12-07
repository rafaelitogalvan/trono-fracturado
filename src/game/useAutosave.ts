import { useEffect } from 'react';
import { useGameStore } from '../store/useGameStore';
import { clearGame, saveGame } from './autosave';

export function autosaveNow(): void {
  const state = useGameStore.getState();
  if (state.status.isGameOver) {
    clearGame();
    return;
  }
  saveGame({
    fen: state.fen,
    initialFen: state.initialFen,
    sans: state.history.map((record) => record.san),
    playerColor: state.playerColor,
    difficulty: state.difficulty,
    mode: state.mode,
    ambience: state.ambience,
    mission: state.mission,
    timeControl: state.clock.control,
  });
}

export function useAutosave(): void {
  useEffect(() => {
    return useGameStore.subscribe((state, previous) => {
      const relevant =
        state.fen !== previous.fen ||
        state.playerColor !== previous.playerColor ||
        state.initialFen !== previous.initialFen ||
        state.mode !== previous.mode ||
        state.ambience !== previous.ambience ||
        state.status.isGameOver !== previous.status.isGameOver;
      if (!relevant) return;
      if (state.status.isGameOver) {
        clearGame();
        return;
      }
      if (state.history.length === 0 && previous.history.length === 0 && state.initialFen === previous.initialFen) {
        return;
      }
      autosaveNow();
    });
  }, []);
}
