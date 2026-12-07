import { useEffect, useState } from 'react';
import { directorState } from '../animation/directorStatus';
import { useGameStore } from '../store/useGameStore';
import { cuesForGameOver, cuesForMove } from './cues';
import { soundEngine } from './SoundEngine';
import type { AudioState, ScoreMode } from './SoundEngine';

export function useAudioState(): AudioState {
  const [state, setState] = useState<AudioState>(soundEngine.state);
  useEffect(() => soundEngine.subscribe(setState), []);
  return state;
}

export function useSoundBridge(): void {
  useEffect(() => {
    const unlock = (): void => {
      soundEngine.arm();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);

    const unsubscribe = useGameStore.subscribe((state, previous) => {
      if (state.selected !== previous.selected) {
        if (state.selected) soundEngine.play('tap', 0.75);
      }
      const move = state.lastMove !== previous.lastMove && state.history.length > previous.history.length
        ? state.lastMove
        : null;
      if (move) {
        for (const cue of cuesForMove(move, state.playerColor)) {
          if (directorState.attached && state.activeEvent?.kind === 'duel' &&
              (cue.id === 'clash' || cue.id === 'arcane' || cue.id === 'siege')) continue;
          soundEngine.play(cue.id, cue.intensity);
        }
      }
      if (!previous.status.isGameOver && state.status.isGameOver && !move?.isCheckmate) {
        for (const cue of cuesForGameOver(state.status, state.playerColor)) {
          soundEngine.play(cue.id, cue.intensity);
        }
      }
    });

    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      unsubscribe();
    };
  }, []);
}

export function playInterfaceSound(): void {
  soundEngine.play('ui', 0.8);
}

export function useSoundtrack(mode: ScoreMode | null): void {
  const { ready } = useAudioState();
  useEffect(() => {
    if (!mode || !ready) return;
    soundEngine.startScore(mode);
    return () => soundEngine.stopScore();
  }, [mode, ready]);
}
