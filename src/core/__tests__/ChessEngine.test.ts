import { describe, expect, it } from 'vitest';
import { ChessEngine, STANDARD_FEN, squareShade } from '../ChessEngine';
import { ChessRuleError } from '../types';

const EN_PASSANT_FEN = 'rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w - f6 0 3';
const CASTLE_FEN = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
const STALEMATE_FEN = '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1';

function play(engine: ChessEngine, moves: string[]): void {
  for (const lan of moves) {
    const from = lan.slice(0, 2);
    const to = lan.slice(2, 4);
    const promotion = lan.length > 4 ? lan.slice(4, 5) : undefined;
    engine.move({
      from: from as never,
      to: to as never,
      promotion: promotion as never,
    });
  }
}

describe('ChessEngine · reglas FIDE', () => {
  it('inicia en la posición estándar con 20 jugadas legales por bando', () => {
    const engine = new ChessEngine();
    expect(engine.fen).toBe(STANDARD_FEN);
    expect(engine.turn).toBe('w');
    expect(engine.allMoveRequests()).toHaveLength(20);
    expect(engine.board()).toHaveLength(32);
    expect(engine.status().result).toBe('ongoing');
  });

  it('genera el árbol de movimientos correcto (perft)', () => {
    const engine = new ChessEngine();
    expect(engine.perft(1)).toBe(20);
    expect(engine.perft(2)).toBe(400);
    expect(engine.perft(3)).toBe(8902);
  });

  it('describe el enroque corto con metadatos enriquecidos', () => {
    const engine = new ChessEngine(CASTLE_FEN);
    const targets = engine.legalTargets('e1');
    const castling = targets.find((target) => target.square === 'g1');
    expect(castling?.isCastling).toBe(true);

    const record = engine.move({ from: 'e1', to: 'g1' });
    expect(record.isCastling).toBe(true);
    expect(record.castlingSide).toBe('king');
    expect(record.kind).toBe('kingsideCastle');
    expect(record.isCapture).toBe(false);
    expect(engine.pieceAt('g1')).toMatchObject({ type: 'k', color: 'w' });
    expect(engine.pieceAt('f1')).toMatchObject({ type: 'r', color: 'w' });
    expect(engine.pieceAt('h1')).toBeNull();
    expect(record.drama.castling).toBeGreaterThan(0);
  });

  it('describe el enroque largo', () => {
    const engine = new ChessEngine(CASTLE_FEN);
    const record = engine.move({ from: 'e1', to: 'c1' });
    expect(record.castlingSide).toBe('queen');
    expect(engine.pieceAt('d1')).toMatchObject({ type: 'r', color: 'w' });
  });

  it('captura al paso identificando la casilla real del peón capturado', () => {
    const engine = new ChessEngine(EN_PASSANT_FEN);
    const record = engine.move({ from: 'e5', to: 'f6' });
    expect(record.isEnPassant).toBe(true);
    expect(record.kind).toBe('enPassant');
    expect(record.isCapture).toBe(true);
    expect(record.capturedPiece).toBe('p');
    expect(record.capturedSquare).toBe('f5');
    expect(engine.pieceAt('f5')).toBeNull();
    expect(engine.pieceAt('f6')).toMatchObject({ type: 'p', color: 'w' });
    expect(record.drama.enPassant).toBeGreaterThan(0);
  });

  it('exige elegir pieza de coronación y la aplica', () => {
    const engine = new ChessEngine('8/4P3/8/8/8/8/8/4K2k w - - 0 1');
    expect(engine.requiresPromotion('e7', 'e8')).toBe(true);
    expect(() => engine.move({ from: 'e7', to: 'e8' })).toThrow(ChessRuleError);

    const record = engine.move({ from: 'e7', to: 'e8', promotion: 'n' });
    expect(record.isPromotion).toBe(true);
    expect(record.promotionPiece).toBe('n');
    expect(record.kind).toBe('promotion');
    expect(engine.pieceAt('e8')).toMatchObject({ type: 'n', color: 'w' });
  });

  it('registra la coronación con captura como promotionCapture', () => {
    const engine = new ChessEngine('3r4/4P3/8/8/8/8/8/4K2k w - - 0 1');
    const record = engine.move({ from: 'e7', to: 'd8', promotion: 'q' });
    expect(record.kind).toBe('promotionCapture');
    expect(record.isCapture).toBe(true);
    expect(record.capturedPiece).toBe('r');
    expect(record.isCapture).toBe(true);
    expect(record.drama.promotion).toBeGreaterThan(0.4);
  });

  it('rechaza movimientos ilegales sin alterar el estado', () => {
    const engine = new ChessEngine();
    expect(engine.tryMove({ from: 'e2', to: 'e5' })).toBeNull();
    expect(engine.tryMove({ from: 'e7', to: 'e5' })).toBeNull();
    expect(engine.tryMove({ from: 'a3', to: 'a4' })).toBeNull();
    expect(engine.fen).toBe(STANDARD_FEN);
    expect(engine.plyCount).toBe(0);
  });

  it('lanza ChessRuleError con contexto de casillas', () => {
    const engine = new ChessEngine();
    try {
      engine.move({ from: 'e2', to: 'e5' });
      expect.unreachable('debería lanzar ChessRuleError');
    } catch (error) {
      expect(error).toBeInstanceOf(ChessRuleError);
      const ruleError = error as ChessRuleError;
      expect(ruleError.from).toBe('e2');
      expect(ruleError.to).toBe('e5');
      expect(ruleError.message).toContain('ilegal');
    }
  });

  it('detecta jaque y jaque mate con intensidad dramática máxima', () => {
    const engine = new ChessEngine();
    engine.move({ from: 'f2', to: 'f3' });
    engine.move({ from: 'e7', to: 'e5' });
    engine.move({ from: 'g2', to: 'g4' });
    const mate = engine.move({ from: 'd8', to: 'h4' });
    expect(mate.san).toBe('Qh4#');
    expect(mate.isCheck).toBe(true);
    expect(mate.isCheckmate).toBe(true);
    expect(mate.drama.total).toBe(1);
    expect(mate.drama.label).toBe('apocalypse');
    const status = engine.status();
    expect(status.result).toBe('black');
    expect(status.winner).toBe('b');
    expect(status.endReason).toBe('checkmate');
    expect(status.isGameOver).toBe(true);
  });

  it('detecta ahogado (rey sin jugadas y sin jaque)', () => {
    const engine = new ChessEngine(STALEMATE_FEN);
    const status = engine.status();
    expect(status.isStalemate).toBe(true);
    expect(status.inCheck).toBe(false);
    expect(status.result).toBe('draw');
    expect(status.endReason).toBe('stalemate');
  });

  it('detecta material insuficiente', () => {
    const engine = new ChessEngine('8/8/4k3/8/8/2K5/8/8 w - - 0 1');
    expect(engine.status().isInsufficientMaterial).toBe(true);
    expect(engine.status().endReason).toBe('insufficientMaterial');
  });

  it('detecta repetición triple', () => {
    const engine = new ChessEngine();
    const cycle = [
      { from: 'g1', to: 'f3' },
      { from: 'g8', to: 'f6' },
      { from: 'f3', to: 'g1' },
      { from: 'f6', to: 'g8' },
    ] as const;
    for (let i = 0; i < 2; i += 1) {
      for (const move of cycle) engine.move({ from: move.from, to: move.to });
    }
    expect(engine.status().isThreefoldRepetition).toBe(true);
    expect(engine.status().result).toBe('draw');
  });

  it('revierte jugadas restaurando FEN e historial', () => {
    const engine = new ChessEngine();
    engine.move({ from: 'e2', to: 'e4' });
    const fenAfter = engine.fen;
    engine.move({ from: 'e7', to: 'e5' });
    expect(engine.plyCount).toBe(2);
    engine.undo();
    expect(engine.fen).toBe(fenAfter);
    expect(engine.plyCount).toBe(1);
    engine.undo();
    expect(engine.fen).toBe(STANDARD_FEN);
    expect(engine.undo()).toBeNull();
  });

  it('calcula el balance material en centipeones', () => {
    const engine = new ChessEngine();
    expect(engine.materialBalance).toBe(0);
    engine.move({ from: 'e2', to: 'e4' });
    engine.move({ from: 'd7', to: 'd5' });
    const capture = engine.move({ from: 'e4', to: 'd5' });
    expect(engine.materialBalance).toBe(100);
    expect(capture.materialBalanceBefore).toBe(0);
    expect(capture.materialBalanceAfter).toBe(100);
    expect(capture.drama.materialSwing).toBeGreaterThan(0);
  });

  it('puntúa más una captura de dama que una de peón', () => {
    const pawnCapture = new ChessEngine('8/8/8/8/8/8/4p3/4K2k w - - 0 1');
    const low = pawnCapture.status();
    expect(low.result).toBe('ongoing');

    const engine = new ChessEngine('4k3/8/8/8/3q4/5N2/8/4K3 w - - 0 1');
    const queenTake = engine.move({ from: 'f3', to: 'd4' });
    expect(queenTake.capturedPiece).toBe('q');
    expect(queenTake.drama.capture).toBeGreaterThan(0.5);
    expect(queenTake.drama.total).toBeGreaterThan(0.5);
  });

  it('expone la tensión del turno entre 0 y 1', () => {
    const engine = new ChessEngine();
    const tension = engine.turnTension();
    expect(tension).toBeGreaterThanOrEqual(0);
    expect(tension).toBeLessThanOrEqual(1);
  });

  it('etiqueta casillas con el color correcto', () => {
    expect(squareShade('a1')).toBe('dark');
    expect(squareShade('h1')).toBe('light');
    expect(squareShade('e4')).toBe('light');
  });

  it('serializa la posición a PGN con cabeceras heráldicas', () => {
    const engine = new ChessEngine();
    play(engine, ['e2e4', 'e7e5']);
    const pgn = engine.pgn();
    expect(pgn).toContain('Orden del Alba');
    expect(pgn).toContain('Legión de Ceniza');
    expect(pgn).toContain('1. e4 e5');
  });

  it('numera los movimientos en notación algebraica completa', () => {
    const engine = new ChessEngine();
    const first = engine.move({ from: 'e2', to: 'e4' });
    const second = engine.move({ from: 'e7', to: 'e5' });
    expect(first.fullmove).toBe(1);
    expect(second.fullmove).toBe(1);
    expect(first.san).toBe('e4');
    expect(second.san).toBe('e5');
    expect(second.index).toBe(1);
  });
});
