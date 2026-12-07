import type { PieceColor } from '../core/types';

export type TimeControlId = 'blitz' | 'rapid' | 'unlimited';

export interface TimeControl {
  id: TimeControlId;
  label: string;
  initialMs: number;
  description: string;
}

export const TIME_CONTROLS: Record<TimeControlId, TimeControl> = {
  blitz: {
    id: 'blitz',
    label: 'Blitz',
    initialMs: 3 * 60 * 1000,
    description: 'Tres minutos por comandante: el trono se decide a golpe de reflejo.',
  },
  rapid: {
    id: 'rapid',
    label: 'Rápida',
    initialMs: 10 * 60 * 1000,
    description: 'Diez minutos por comandante: margen para pensar sin dormirse.',
  },
  unlimited: {
    id: 'unlimited',
    label: 'Sin límite',
    initialMs: 0,
    description: 'Sin reloj. Solo la crónica decide cuándo termina.',
  },
};

export const TIME_CONTROL_IDS: TimeControlId[] = ['blitz', 'rapid', 'unlimited'];

export interface ClockState {
  control: TimeControlId;
  whiteMs: number;
  blackMs: number;
  running: boolean;
}

export function createClock(control: TimeControlId): ClockState {
  const spec = TIME_CONTROLS[control] ?? TIME_CONTROLS.unlimited;
  return {
    control: spec.id,
    whiteMs: spec.initialMs,
    blackMs: spec.initialMs,
    running: spec.initialMs > 0,
  };
}

export function clockMilliseconds(clock: ClockState, color: PieceColor): number {
  return color === 'w' ? clock.whiteMs : clock.blackMs;
}

export function tickClock(clock: ClockState, color: PieceColor, deltaMs: number): ClockState {
  if (!clock.running || deltaMs <= 0) return clock;
  if (color === 'w') {
    const whiteMs = Math.max(0, clock.whiteMs - deltaMs);
    return { ...clock, whiteMs, running: whiteMs > 0 && clock.blackMs > 0 };
  }
  const blackMs = Math.max(0, clock.blackMs - deltaMs);
  return { ...clock, blackMs, running: clock.whiteMs > 0 && blackMs > 0 };
}

export function expiredSide(clock: ClockState): PieceColor | null {
  if (clock.control === 'unlimited') return null;
  const whiteOut = clock.whiteMs <= 0;
  const blackOut = clock.blackMs <= 0;
  if (whiteOut && !blackOut) return 'w';
  if (blackOut && !whiteOut) return 'b';
  if (whiteOut && blackOut) return clock.whiteMs <= clock.blackMs ? 'w' : 'b';
  return null;
}

export function formatClock(ms: number): string {
  const safe = Math.max(0, ms);
  const totalSeconds = Math.floor(safe / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (safe < 10_000) {
    const tenths = Math.floor((safe % 1000) / 100);
    return `${minutes}:${seconds.toString().padStart(2, '0')}.${tenths}`;
  }
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
