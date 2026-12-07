import { useEffect } from 'react';
import { useGameStore } from '../store/useGameStore';

export function useCinematicClock(): void {
  const activeEvent = useGameStore((state) => state.activeEvent);
  const completeActiveEvent = useGameStore((state) => state.completeActiveEvent);

  useEffect(() => {
    if (!activeEvent) return;
    const timer = window.setTimeout(() => {
      completeActiveEvent();
    }, activeEvent.durationMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [activeEvent, completeActiveEvent]);
}
