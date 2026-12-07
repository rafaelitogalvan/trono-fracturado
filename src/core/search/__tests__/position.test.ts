import { describe, expect, it } from 'vitest';
import { Position, moveTo, squareFromName, squareName } from '../position';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const KIWIPETE = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';
const ENDGAME = '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1';
const PROMOTION_HEAVY = 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1';
const PINS = 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8';

describe('Position · generador de movimientos', () => {
  it('coincide con los nodos perft de referencia', () => {
    const cases: [string, number[]][] = [
      [START, [20, 400, 8902, 197_281]],
      [KIWIPETE, [48, 2039, 97_862]],
      [ENDGAME, [14, 191, 2812, 43_238]],
      [PROMOTION_HEAVY, [6, 264, 9467]],
      [PINS, [44, 1486, 62_379]],
    ];
    for (const [fen, expected] of cases) {
      const position = new Position(fen);
      expected.forEach((nodes, index) => {
        expect(position.perft(index + 1), `perft(${index + 1}) de ${fen}`).toBe(nodes);
      });
    }
  });

  it('conserva el estado tras 200 jugadas de ida y vuelta', () => {
    const position = new Position(KIWIPETE);
    const original = position.fen();
    const seen: number[] = [];
    for (let i = 0; i < 200; i += 1) {
      const moves = position.generateLegalMoves();
      const move = moves[i % moves.length];
      position.make(move);
      seen.push(move);
    }
    for (let i = seen.length - 1; i >= 0; i -= 1) {
      position.unmake(seen[i]);
    }
    expect(position.fen()).toBe(original);
  });

  it('traduce casillas entre notación algebraica y 0x88', () => {
    expect(squareName(squareFromName('e4'))).toBe('e4');
    expect(squareName(squareFromName('a1'))).toBe('a1');
    expect(squareName(squareFromName('h8'))).toBe('h8');
    expect(squareFromName('z9')).toBe(-1);
  });

  it('detecta jaque y mate con el rey en la red', () => {
    const position = new Position('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1');
    expect(position.inCheck()).toBe(false);
    const mate = position.generateLegalMoves().find((move) => squareName(moveTo(move)) === 'a8');
    expect(mate).toBeDefined();
    if (mate !== undefined) {
      position.make(mate);
      expect(position.inCheck()).toBe(true);
      expect(position.generateLegalMoves()).toHaveLength(0);
      position.unmake(mate);
    }
  });

  it('detecta ahogado sin jugadas legales', () => {
    const position = new Position('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
    expect(position.generateLegalMoves()).toHaveLength(0);
    expect(position.inCheck()).toBe(false);
  });

  it('redondea el FEN de ida y vuelta sin pérdida', () => {
    for (const fen of [START, KIWIPETE, ENDGAME, PROMOTION_HEAVY, PINS]) {
      expect(new Position(fen).fen()).toBe(fen);
    }
  });
});
