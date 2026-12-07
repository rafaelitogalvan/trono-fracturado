import { useEffect, useState } from 'react';
import { directorState } from '../animation/directorStatus';
import { useGameStore } from '../store/useGameStore';

export function useCinematicClock(): void {
  const activeEvent = useGameStore((state) => state.activeEvent);
  const completeActiveEvent = useGameStore((state) => state.completeActiveEvent);

  useEffect(() => {
    if (!activeEvent) return;
    if (directorState.attached) return;
    const timer = window.setTimeout(() => {
      if (directorState.attached) return;
      completeActiveEvent();
    }, activeEvent.durationMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [activeEvent, completeActiveEvent]);
}

export interface TypewriterState {
  shown: string;
  done: boolean;
  skip: () => void;
}

interface TypewriterProgress {
  text: string;
  count: number;
  skipped: boolean;
}

export function useTypewriter(text: string, speedMs = 18): TypewriterState {
  const [progress, setProgress] = useState<TypewriterProgress>({ text, count: 0, skipped: false });
  const current: TypewriterProgress = progress.text === text ? progress : { text, count: 0, skipped: false };

  useEffect(() => {
    if (current.skipped || current.count >= text.length) return;
    const timer = window.setTimeout(() => {
      setProgress((previous) => {
        const base = previous.text === text ? previous : { text, count: 0, skipped: false };
        return { ...base, count: base.count + 1 };
      });
    }, speedMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [current.count, current.skipped, speedMs, text]);

  const shown = current.skipped ? text : text.slice(0, current.count);

  return {
    shown,
    done: shown.length >= text.length,
    skip: () => {
      setProgress((previous) => ({ ...previous, text, skipped: true }));
    },
  };
}

export function useClockTicker(suspended = false): void {
  const running = useGameStore((state) => state.clock.running);

  useEffect(() => {
    if (!running || suspended) return;
    let last = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const timer = window.setInterval(() => {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const delta = now - last;
      last = now;
      useGameStore.getState().tickClock(delta);
    }, 250);
    return () => {
      window.clearInterval(timer);
    };
  }, [running, suspended]);
}
