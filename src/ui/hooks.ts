import { useEffect } from 'react';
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
