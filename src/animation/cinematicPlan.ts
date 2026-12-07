import type { CinematicEvent, DuelEvent } from './events';
import { cinematicScale } from '../settings/preferences';
import type { CinematicIntensity } from '../settings/preferences';

export const MIN_EVENT_MS = 140;
export const MIN_HIT_STOP_MS = 24;

function scale(ms: number, factor: number, floor = MIN_EVENT_MS): number {
  return Math.max(floor, Math.round(ms * factor));
}

function scaleDuel(event: DuelEvent, factor: number): DuelEvent {
  const durationMs = scale(event.durationMs, factor);
  const hitStopMs = scale(event.hitStopMs, factor, MIN_HIT_STOP_MS);
  const focusMs = scale(event.focusMs, factor, 40);
  const executionMs = scale(event.executionMs, factor, 60);
  const impactMs = Math.min(durationMs - 60, Math.max(focusMs + 40, scale(event.impactMs, factor)));
  return { ...event, durationMs, focusMs, executionMs, impactMs, hitStopMs };
}

export function scaleCinematicEvent(event: CinematicEvent, factor: number): CinematicEvent {
  if (!(factor > 0) || factor === 1) return event;
  if (event.kind === 'duel') return scaleDuel(event, factor);
  return { ...event, durationMs: scale(event.durationMs, factor) };
}

export function scaleCinematicSequence(
  events: CinematicEvent[],
  intensity: CinematicIntensity,
): CinematicEvent[] {
  const factor = cinematicScale(intensity);
  if (factor === 1) return events;
  return events.map((event) => scaleCinematicEvent(event, factor));
}

export function sequenceDurationMs(events: CinematicEvent[]): number {
  return events.reduce((total, event) => total + event.durationMs, 0);
}
