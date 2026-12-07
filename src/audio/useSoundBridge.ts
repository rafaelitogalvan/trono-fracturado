import { useEffect, useState } from 'react';
import { useGameStore } from '../store/useGameStore';
import { cuesForGameOver, cuesForMove } from './cues';
import { soundEngine } from './SoundEngine';
import type { AudioState } from './SoundEngine';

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
      if (state.isResolving && !previous.isResolving) soundEngine.play('clash', 1.1);
      if (state.selected !== previous.selected) {
        if (state.selected) soundEngine.play('tap', 0.75);
        return;
      }
      if (state.lastMove !== previous.lastMove && state.lastMove) {
        for (const cue of cuesForMove(state.lastMove, state.playerColor)) {
          soundEngine.play(cue.id, cue.intensity);
        }
        return;
      }
      if (!previous.status.isGameOver && state.status.isGameOver) {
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
