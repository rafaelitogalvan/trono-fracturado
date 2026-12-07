import { describe, expect, it } from 'vitest';
import type { CinematicEvent, DuelEvent, TraverseEvent } from '../events';
import {
  MIN_EVENT_MS,
  MIN_HIT_STOP_MS,
  scaleCinematicEvent,
  scaleCinematicSequence,
  sequenceDurationMs,
} from '../cinematicPlan';
import type { BoardPiece, DramaticScore } from '../../core/types';

const DRAMA: DramaticScore = {
  total: 0.6,
  label: 'clash',
  capture: 0.4,
  check: 0,
  mate: 0,
  promotion: 0,
  castling: 0,
  enPassant: 0,
  materialSwing: 0.2,
};

function piece(color: 'w' | 'b', type: 'p' | 'n'): BoardPiece {
  return { square: color === 'w' ? 'e4' : 'd5', type, color, faction: color === 'w' ? 'dawn' : 'ash' };
}

function duel(overrides: Partial<DuelEvent> = {}): DuelEvent {
  return {
    id: 'duel-1',
    kind: 'duel',
    durationMs: 2200,
    priority: 3,
    drama: 0.6,
    attacker: piece('w', 'p'),
    defender: piece('b', 'n'),
    attackerTarget: 'd5',
    defenderSquare: 'd5',
    choreography: 'cleave',
    focusMs: 500,
    executionMs: 1000,
    impactMs: 1500,
    hitStopMs: 60,
    cameraShake: 0.4,
    debrisBurst: 18,
    dramaScore: DRAMA,
    ...overrides,
  };
}

function traverse(durationMs = 900): TraverseEvent {
  return {
    id: 'traverse-1',
    kind: 'traverse',
    durationMs,
    priority: 1,
    drama: 0.1,
    from: 'e2',
    to: 'e4',
    piece: 'p',
    color: 'w',
    style: 'march',
    dustTrail: true,
  };
}

describe('ritmo · plan cinemático', () => {
  it('deja intacta la secuencia con intensidad completa', () => {
    const events: CinematicEvent[] = [duel(), traverse()];
    expect(scaleCinematicSequence(events, 'full')).toBe(events);
  });

  it('acorta la secuencia sin alterar su orden ni su tipo', () => {
    const brief = scaleCinematicSequence([duel(), traverse()], 'brief');
    const off = scaleCinematicSequence([duel(), traverse()], 'off');
    expect(brief.map((event) => event.kind)).toEqual(['duel', 'traverse']);
    expect(sequenceDurationMs(brief)).toBeLessThan(sequenceDurationMs([duel(), traverse()]));
    expect(sequenceDurationMs(off)).toBeLessThan(sequenceDurationMs(brief));
  });

  it('mantiene coherentes los actos del duelo al comprimirlo', () => {
    const brief = scaleCinematicEvent(duel(), 0.45) as DuelEvent;
    expect(brief.focusMs).toBeGreaterThanOrEqual(40);
    expect(brief.focusMs).toBeLessThan(brief.impactMs);
    expect(brief.impactMs).toBeLessThan(brief.durationMs);
    expect(brief.executionMs).toBeGreaterThan(brief.focusMs);
    expect(brief.hitStopMs).toBeGreaterThanOrEqual(MIN_HIT_STOP_MS);
    expect(brief.durationMs).toBeLessThanOrEqual(2200);
  });

  it('respeta los mínimos legibles al desactivar la cinemática', () => {
    const off = scaleCinematicEvent(duel(), 0.12) as DuelEvent;
    expect(off.durationMs).toBeGreaterThanOrEqual(MIN_EVENT_MS);
    expect(off.hitStopMs).toBeGreaterThanOrEqual(MIN_HIT_STOP_MS);
    expect(off.impactMs).toBeLessThan(off.durationMs);
    const quick = scaleCinematicEvent(traverse(600), 0.12) as TraverseEvent;
    expect(quick.durationMs).toBeGreaterThanOrEqual(MIN_EVENT_MS);
    expect(quick.from).toBe('e2');
  });

  it('no altera eventos con un factor inválido o neutro', () => {
    const event = traverse(800);
    expect(scaleCinematicEvent(event, 1)).toBe(event);
    expect(scaleCinematicEvent(event, 0)).toBe(event);
    expect(scaleCinematicEvent(event, -2)).toBe(event);
  });

  it('suma la duración total de la cola', () => {
    expect(sequenceDurationMs([])).toBe(0);
    expect(sequenceDurationMs([traverse(700), traverse(500)])).toBe(1200);
  });
});
