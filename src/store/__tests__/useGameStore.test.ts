import { beforeEach, describe, expect, it } from 'vitest';
import { buildCinematicSequence } from '../../animation/events';
import { ChessEngine } from '../../core/ChessEngine';
import { isBoardLocked, useGameStore } from '../useGameStore';

const CAPTURE_FEN = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
const PROMOTION_FEN = '8/4P3/8/8/8/8/8/4K2k w - - 0 1';
const CASTLE_FEN = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
const MATE_IN_ONE = '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1';

function drain(): void {
  let guard = 0;
  while (useGameStore.getState().isResolving && guard < 50) {
    useGameStore.getState().completeActiveEvent();
    guard += 1;
  }
}

describe('useGameStore · sincronización lógica ↔ cinemática', () => {
  beforeEach(() => {
    useGameStore.getState().newGame({ playerColor: 'w', difficulty: 'escudero' });
    drain();
  });

  it('arranca en la posición inicial con el tablero desbloqueado', () => {
    const state = useGameStore.getState();
    expect(state.board).toHaveLength(32);
    expect(state.turn).toBe('w');
    expect(state.status.result).toBe('ongoing');
    expect(isBoardLocked(state)).toBe(false);
  });

  it('selecciona una pieza y expone sus destinos legales', () => {
    useGameStore.getState().selectSquare('e2');
    const state = useGameStore.getState();
    expect(state.selected).toBe('e2');
    expect(state.legalTargets.map((target) => target.square)).toEqual(['e3', 'e4']);
    expect(state.legalTargets.every((target) => target.kind === 'move')).toBe(true);
  });

  it('mueve y encola la cinemática de desplazamiento', () => {
    const outcome = useGameStore.getState().attemptMove('e2', 'e4');
    expect(outcome.status).toBe('applied');
    const state = useGameStore.getState();
    expect(state.turn).toBe('b');
    expect(state.history).toHaveLength(1);
    expect(state.activeEvent?.kind).toBe('traverse');
    expect(state.isResolving).toBe(true);
  });

  it('bloquea el tablero mientras se reproduce una animación', () => {
    useGameStore.getState().attemptMove('e2', 'e4');
    expect(isBoardLocked(useGameStore.getState())).toBe(true);
    const blocked = useGameStore.getState().attemptMove('e7', 'e5');
    expect(blocked.status).toBe('locked');
    drain();
    expect(useGameStore.getState().isResolving).toBe(false);
    expect(useGameStore.getState().activeEvent).toBeNull();
  });

  it('emite un duelo con coreografía al capturar', () => {
    useGameStore.getState().newGame({ fen: CAPTURE_FEN, playerColor: 'w' });
    useGameStore.getState().attemptMove('e4', 'd5');
    const event = useGameStore.getState().activeEvent;
    expect(event?.kind).toBe('duel');
    if (event && event.kind === 'duel') {
      expect(event.choreography).toBe('cleave');
      expect(event.attacker.square).toBe('e4');
      expect(event.defender.square).toBe('d5');
      expect(event.hitStopMs).toBe(60);
      expect(event.durationMs).toBeGreaterThan(2000);
      expect(event.cameraShake).toBeGreaterThan(0);
      expect(event.debrisBurst).toBeGreaterThan(0);
    }
  });

  it('aplica y registra Dxh5 sin esperar una cinemática en 2D', () => {
    const { newGame, setBoardView, selectSquare } = useGameStore.getState();
    newGame({
      fen: 'rnbqkbnr/ppppppp1/8/7p/4P3/8/PPPP1PPP/RNBQKBNR w KQkq h6 0 2',
      playerColor: 'w',
    });
    setBoardView('board2d');
    try {
      selectSquare('d1');
      expect(useGameStore.getState().legalTargets).toContainEqual(expect.objectContaining({ square: 'h5', kind: 'capture' }));
      selectSquare('h5');
      const state = useGameStore.getState();
      expect(state.lastMove).toMatchObject({ san: 'Qxh5', capturedPiece: 'p' });
      expect(state.board.find((piece) => piece.square === 'h5')).toMatchObject({ color: 'w', type: 'q' });
      expect(state.battleLog).toHaveLength(1);
      expect(state.activeEvent).toBeNull();
    } finally {
      setBoardView('diorama');
      newGame();
    }
  });

  it('resuelve la coronación en dos pasos', () => {
    useGameStore.getState().newGame({ fen: PROMOTION_FEN, playerColor: 'w' });
    const first = useGameStore.getState().attemptMove('e7', 'e8');
    expect(first.status).toBe('promotionRequired');
    expect(useGameStore.getState().pendingPromotion).toEqual({ from: 'e7', to: 'e8' });

    const applied = useGameStore.getState().resolvePromotion('q');
    expect(applied.status).toBe('applied');
    const pieces = useGameStore.getState().board;
    expect(pieces.find((piece) => piece.square === 'e8')).toMatchObject({ type: 'q', color: 'w' });
  });

  it('cancela la coronación sin alterar la partida', () => {
    useGameStore.getState().newGame({ fen: PROMOTION_FEN, playerColor: 'w' });
    useGameStore.getState().attemptMove('e7', 'e8');
    useGameStore.getState().cancelPromotion();
    expect(useGameStore.getState().pendingPromotion).toBeNull();
    expect(useGameStore.getState().history).toHaveLength(0);
  });

  it('registra el enroque como evento sincronizado', () => {
    useGameStore.getState().newGame({ fen: CASTLE_FEN, playerColor: 'w' });
    useGameStore.getState().attemptMove('e1', 'g1');
    const event = useGameStore.getState().activeEvent;
    expect(event?.kind).toBe('castle');
    if (event && event.kind === 'castle') {
      expect(event.king).toEqual({ from: 'e1', to: 'g1' });
      expect(event.rook).toEqual({ from: 'h1', to: 'f1' });
    }
  });

  it('anuncia el jaque mate y cierra la partida', () => {
    useGameStore.getState().newGame({ fen: MATE_IN_ONE, playerColor: 'w' });
    useGameStore.getState().attemptMove('a1', 'a8');
    const state = useGameStore.getState();
    expect(state.status.result).toBe('white');
    const kinds: string[] = [];
    let guard = 0;
    while (useGameStore.getState().isResolving && guard < 50) {
      const active = useGameStore.getState().activeEvent;
      if (active) kinds.push(active.kind);
      useGameStore.getState().completeActiveEvent();
      guard += 1;
    }
    expect(kinds).toContain('checkmate');
    expect(kinds).toContain('matchEnd');
  });

  it('revierte la jugada propia y cancela la respuesta pendiente de la IA', () => {
    useGameStore.getState().attemptMove('e2', 'e4');
    drain();
    expect(useGameStore.getState().isThinking).toBe(true);
    useGameStore.getState().undoMove();
    const state = useGameStore.getState();
    expect(state.history).toHaveLength(0);
    expect(state.turn).toBe('w');
    expect(state.isThinking).toBe(false);
  });

  it('revierte la respuesta del rival tras resolverse la cinemática', async () => {
    useGameStore.getState().attemptMove('e2', 'e4');
    drain();
    await useGameStore.getState().requestBotMove();
    drain();
    expect(useGameStore.getState().history).toHaveLength(2);
    useGameStore.getState().undoMove();
    expect(useGameStore.getState().history).toHaveLength(0);
    expect(useGameStore.getState().turn).toBe('w');
  });

  it('la IA responde cuando le toca mover', async () => {
    useGameStore.getState().newGame({ fen: CAPTURE_FEN, playerColor: 'w' });
    drain();
    useGameStore.getState().attemptMove('e4', 'd5');
    drain();
    drain();
    await useGameStore.getState().requestBotMove();
    const state = useGameStore.getState();
    expect(state.history.length).toBeGreaterThanOrEqual(2);
    expect(state.turn).toBe('w');
  });

  it('rechaza movimiento ilegal sin romper el estado', () => {
    const outcome = useGameStore.getState().attemptMove('e2', 'e5');
    expect(outcome.status).toBe('rejected');
    expect(useGameStore.getState().history).toHaveLength(0);
    expect(useGameStore.getState().banner).toContain('ilegal');
  });

  it('reinicia la partida limpiando colas y selección', () => {
    useGameStore.getState().attemptMove('e2', 'e4');
    useGameStore.getState().newGame();
    const state = useGameStore.getState();
    expect(state.history).toHaveLength(0);
    expect(state.activeEvent).toBeNull();
    expect(state.isResolving).toBe(false);
    expect(state.selected).toBeNull();
  });
});

describe('buildCinematicSequence · contrato lógico → animación', () => {
  it('ordena los actos del duelo antes de los eventos de estado', () => {
    const engine = new ChessEngine('4k3/8/8/8/3q4/5N2/8/4K3 w - - 0 1');
    const boardBefore = engine.board();
    const record = engine.move({ from: 'f3', to: 'd4' });
    const events = buildCinematicSequence({
      record,
      boardBefore,
      status: engine.status(),
      matchOver: false,
    });
    expect(events[0].kind).toBe('duel');
    const duel = events[0];
    if (duel.kind === 'duel') {
      expect(duel.choreography).toBe('lanceCharge');
      expect(duel.focusMs + duel.executionMs).toBeLessThan(duel.impactMs + duel.hitStopMs);
    }
    expect(events.every((event) => event.durationMs > 0)).toBe(true);
  });

  it('asigna coreografías distintas por clase de pieza', () => {
    const choreographyFor = (fen: string, from: never, to: never): string | undefined => {
      const engine = new ChessEngine(fen);
      const boardBefore = engine.board();
      const record = engine.move({ from, to });
      const events = buildCinematicSequence({
        record,
        boardBefore,
        status: engine.status(),
        matchOver: false,
      });
      const duel = events.find((event) => event.kind === 'duel');
      return duel && duel.kind === 'duel' ? duel.choreography : undefined;
    };
    expect(choreographyFor('4k3/8/8/8/3q4/5N2/8/4K3 w - - 0 1', 'f3' as never, 'd4' as never)).toBe('lanceCharge');
    expect(choreographyFor('4k3/8/8/8/3q4/2B5/8/4K3 w - - 0 1', 'c3' as never, 'd4' as never)).toBe('arcaneBolt');
    expect(choreographyFor('4k3/8/8/8/3q4/8/8/3RK3 w - - 0 1', 'd1' as never, 'd4' as never)).toBe('siegeShot');
    expect(choreographyFor('4k3/8/8/8/3q4/8/8/3QK3 w - - 0 1', 'd1' as never, 'd4' as never)).toBe('royalTeleport');
  });

  it('suelta la selección cuando la cadena cinemática termina', () => {
    useGameStore.getState().newGame({ playerColor: 'w', difficulty: 'escudero' });
    useGameStore.getState().selectSquare('e2');
    expect(useGameStore.getState().legalTargets.length).toBeGreaterThan(0);
    useGameStore.setState({
      isResolving: true,
      activeEvent: {
        id: 'fin',
        kind: 'matchEnd',
        durationMs: 400,
        priority: 4,
        drama: 0.2,
        result: 'draw',
        reason: 'stalemate',
      },
      eventQueue: [],
    });
    useGameStore.getState().completeActiveEvent();
    expect(useGameStore.getState().selected).toBeNull();
    expect(useGameStore.getState().legalTargets).toEqual([]);
    expect(useGameStore.getState().isResolving).toBe(false);
  });

  it('limpia la selección al saltar la cinemática', () => {
    useGameStore.getState().newGame({ playerColor: 'w', difficulty: 'escudero' });
    useGameStore.getState().selectSquare('d2');
    useGameStore.setState({
      isResolving: true,
      activeEvent: {
        id: 'duelo',
        kind: 'matchEnd',
        durationMs: 400,
        priority: 4,
        drama: 0.2,
        result: 'draw',
        reason: 'stalemate',
      },
    });
    useGameStore.getState().skipCinematics();
    expect(useGameStore.getState().selected).toBeNull();
    expect(useGameStore.getState().legalTargets).toEqual([]);
    expect(useGameStore.getState().isResolving).toBe(false);
  });
});
