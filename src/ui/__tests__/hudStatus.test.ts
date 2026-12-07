import { describe, expect, it } from 'vitest';
import type { CinematicEvent, DuelEvent, TraverseEvent } from '../../animation/events';
import type { EndReason, GameStatus, MoveRecord } from '../../core/types';
import {
  battleSummary,
  endReasonLabel,
  eventActorColor,
  lastMoveLabel,
  resolveTurnIndicator,
} from '../hudStatus';

function status(overrides: Partial<GameStatus> = {}): GameStatus {
  return {
    turn: 'w',
    fullmove: 1,
    inCheck: false,
    isCheckmate: false,
    isStalemate: false,
    isDraw: false,
    isInsufficientMaterial: false,
    isThreefoldRepetition: false,
    isFiftyMoveRule: false,
    isGameOver: false,
    result: 'ongoing',
    winner: null,
    endReason: 'ongoing',
    materialBalance: 0,
    ...overrides,
  };
}

function record(overrides: Partial<MoveRecord> = {}): MoveRecord {
  return {
    index: 0,
    fullmove: 1,
    san: 'e4',
    lan: 'e2e4',
    from: 'e2',
    to: 'e4',
    piece: 'p',
    pieceName: 'Peón',
    color: 'w',
    kind: 'doublePawnPush',
    isCapture: false,
    isEnPassant: false,
    isCastling: false,
    castlingSide: null,
    isPromotion: false,
    promotionPiece: null,
    isCheck: false,
    isCheckmate: false,
    isStalemate: false,
    isDraw: false,
    capturedPiece: null,
    capturedPieceName: null,
    capturedSquare: null,
    isDoublePawnPush: true,
    fenBefore: 'inicio',
    fenAfter: 'despues',
    materialBalanceBefore: 0,
    materialBalanceAfter: 0,
    drama: {
      total: 0,
      label: 'calm',
      capture: 0,
      check: 0,
      mate: 0,
      promotion: 0,
      castling: 0,
      enPassant: 0,
      materialSwing: 0,
    },
    ...overrides,
  };
}

function duelEvent(): DuelEvent {
  return {
    id: 'duel',
    kind: 'duel',
    durationMs: 2200,
    priority: 3,
    drama: 0.6,
    attacker: { square: 'e4', type: 'p', color: 'w', faction: 'dawn' },
    defender: { square: 'd5', type: 'n', color: 'b', faction: 'ash' },
    attackerTarget: 'd5',
    defenderSquare: 'd5',
    choreography: 'cleave',
    focusMs: 500,
    executionMs: 1000,
    impactMs: 1500,
    hitStopMs: 60,
    cameraShake: 0.4,
    debrisBurst: 18,
    dramaScore: record().drama,
  };
}

function traverseEvent(): TraverseEvent {
  return {
    id: 'traverse',
    kind: 'traverse',
    durationMs: 700,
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

describe('HUD · sincronización del indicador de turno', () => {
  it('muestra el turno del jugador cuando el tablero está libre', () => {
    const white = resolveTurnIndicator({
      turn: 'w',
      status: status(),
      isResolving: false,
      activeEvent: null,
      isThinking: false,
    });
    expect(white).toEqual({ turn: 'w', label: 'Turno de la Orden del Alba', isCombat: false });

    const black = resolveTurnIndicator({
      turn: 'b',
      status: status({ turn: 'b' }),
      isResolving: false,
      activeEvent: null,
      isThinking: false,
    });
    expect(black.label).toBe('Turno de la Legión de Ceniza');
  });

  it('conserva el bando atacante mientras dura la captura', () => {
    const during = resolveTurnIndicator({
      turn: 'b',
      status: status({ turn: 'b', fullmove: 7 }),
      isResolving: true,
      activeEvent: duelEvent(),
      isThinking: false,
    });
    expect(during).toEqual({ turn: 'w', label: 'Captura en curso', isCombat: true });
  });

  it('cambia el encabezado justo al terminar la cinemática', () => {
    const after = resolveTurnIndicator({
      turn: 'b',
      status: status({ turn: 'b', fullmove: 7 }),
      isResolving: false,
      activeEvent: null,
      isThinking: false,
    });
    expect(after.turn).toBe('b');
    expect(after.label).toBe('Turno de la Legión de Ceniza');
    expect(after.isCombat).toBe(false);
  });

  it('etiqueta un desplazamiento en curso como combate', () => {
    const during = resolveTurnIndicator({
      turn: 'w',
      status: status(),
      isResolving: true,
      activeEvent: traverseEvent(),
      isThinking: false,
    });
    expect(during.label).toBe('Combate en curso');
    expect(during.isCombat).toBe(true);
  });

  it('no marca combate si no hay evento activo', () => {
    const during = resolveTurnIndicator({
      turn: 'w',
      status: status(),
      isResolving: true,
      activeEvent: null,
      isThinking: false,
    });
    expect(during.isCombat).toBe(false);
    expect(during.label).toBe('Turno de la Orden del Alba');
  });

  it('avisa del jaque y del rival pensando', () => {
    expect(
      resolveTurnIndicator({
        turn: 'w',
        status: status({ inCheck: true }),
        isResolving: false,
        activeEvent: null,
        isThinking: false,
      }).label,
    ).toBe('¡Jaque al rey!');
    expect(
      resolveTurnIndicator({
        turn: 'b',
        status: status({ turn: 'b' }),
        isResolving: false,
        activeEvent: null,
        isThinking: true,
      }).label,
    ).toContain('medita');
  });

  it('antepone el desenlace de la batalla a cualquier animación', () => {
    const mate = resolveTurnIndicator({
      turn: 'b',
      status: status({ isCheckmate: true, isGameOver: true, result: 'white', winner: 'w', endReason: 'checkmate' }),
      isResolving: true,
      activeEvent: duelEvent(),
      isThinking: true,
    });
    expect(mate.label).toBe('Jaque mate');
    expect(mate.isCombat).toBe(false);

    expect(
      resolveTurnIndicator({
        turn: 'w',
        status: status({ isStalemate: true, isDraw: true, isGameOver: true, result: 'draw', endReason: 'stalemate' }),
        isResolving: false,
        activeEvent: null,
        isThinking: false,
      }).label,
    ).toContain('Ahogado');

    expect(
      resolveTurnIndicator({
        turn: 'w',
        status: status({ isDraw: true, isGameOver: true, result: 'draw', endReason: 'insufficientMaterial' }),
        isResolving: false,
        activeEvent: null,
        isThinking: false,
      }).label,
    ).toBe('Tablas');
  });
});

describe('HUD · actor de cada evento', () => {
  it('extrae el bando responsable de la animación', () => {
    expect(eventActorColor(null)).toBeNull();
    expect(eventActorColor(duelEvent())).toBe('w');
    expect(eventActorColor(traverseEvent())).toBe('w');
    const check = {
      id: 'c',
      kind: 'check',
      durationMs: 500,
      priority: 2,
      drama: 0.4,
      kingSquare: 'e8',
      color: 'b',
      attacker: 'd6',
    } as CinematicEvent;
    expect(eventActorColor(check)).toBe('b');
    const mate = {
      id: 'm',
      kind: 'checkmate',
      durationMs: 900,
      priority: 4,
      drama: 0.9,
      kingSquare: 'e8',
      color: 'b',
      winner: 'w',
    } as CinematicEvent;
    expect(eventActorColor(mate)).toBe('w');
    const end = {
      id: 'e',
      kind: 'matchEnd',
      durationMs: 600,
      priority: 5,
      drama: 0.2,
      result: 'draw',
      reason: 'stalemate',
    } as CinematicEvent;
    expect(eventActorColor(end)).toBeNull();
  });
});

describe('HUD · píldora de la última jugada', () => {
  it('usa la notación algebraica con el turno correcto', () => {
    expect(lastMoveLabel(null)).toBe('Sin jugadas');
    expect(lastMoveLabel(record({ fullmove: 7, san: 'gxh5' }))).toBe('7. gxh5');
    expect(lastMoveLabel(record({ fullmove: 7, san: 'gxh5', color: 'b' }))).toBe('7... gxh5');
  });
});

describe('HUD · resultado de la batalla', () => {
  it('traduce la causa exacta del final', () => {
    const reasons: EndReason[] = [
      'checkmate',
      'stalemate',
      'insufficientMaterial',
      'threefoldRepetition',
      'fiftyMoveRule',
      'timeout',
      'mission',
      'resignation',
      'ongoing',
    ];
    for (const reason of reasons) {
      expect(endReasonLabel(reason).length).toBeGreaterThan(3);
    }
    expect(endReasonLabel('checkmate')).toBe('Jaque mate');
    expect(endReasonLabel('resignation')).toContain('Abandono');
  });

  it('resume turnos, capturas y jaques de la crónica', () => {
    expect(battleSummary([])).toEqual({ turns: 0, captures: [], checks: 0 });
    const history = [
      record({ index: 0 }),
      record({ index: 1, color: 'b', san: 'd5', isCheck: true }),
      record({ index: 2, san: 'exd5', isCapture: true, capturedPiece: 'p', capturedPieceName: 'Peón' }),
    ];
    const summary = battleSummary(history);
    expect(summary.turns).toBe(2);
    expect(summary.captures).toHaveLength(1);
    expect(summary.captures[0].san).toBe('exd5');
    expect(summary.checks).toBe(1);
  });
});
