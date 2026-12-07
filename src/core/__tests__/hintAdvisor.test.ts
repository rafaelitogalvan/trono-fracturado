import { describe, expect, it } from 'vitest';
import { analyzeBestHint, hintKey } from '../hintAdvisor';

const MATE_IN_ONE = '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1';
const ROYAL_FORK = '4k3/8/N7/3q4/8/8/8/4K3 w - - 0 1';
const FREE_ROOK = '4k3/8/8/r7/8/8/8/R3K3 w - - 0 1';
const KING_IN_CHECK = '4k3/8/8/8/8/8/8/r3K2R w - - 0 1';

describe('core · asesor de pistas tácticas', () => {
  it('detecta el mate en uno', () => {
    const hint = analyzeBestHint(MATE_IN_ONE, { depth: 4, timeBudgetMs: 600 });
    expect(hint).not.toBeNull();
    expect(hint?.intent).toBe('checkmate');
    expect(hint?.mateInPlies).toBe(1);
    expect(hint?.best.san).toContain('#');
    expect(hint?.title.toLowerCase()).toContain('mate');
    expect(hint?.explanation.length).toBeGreaterThan(20);
  });

  it('reconoce un tenedor que ataca rey y dama', () => {
    const hint = analyzeBestHint(ROYAL_FORK, { depth: 4, timeBudgetMs: 600 });
    expect(hint).not.toBeNull();
    expect(hint?.intent).toBe('fork');
    expect(hint?.best.from).toBe('a6');
    expect(hint?.best.to).toBe('c7');
    expect(hint?.threatSquares).toContain('d5');
    expect(hint?.threatSquares.length).toBeGreaterThanOrEqual(2);
    expect(hint?.title).toContain('Ataque doble');
  });

  it('marca como captura la pieza indefensa', () => {
    const hint = analyzeBestHint(FREE_ROOK, { depth: 4, timeBudgetMs: 600 });
    expect(hint).not.toBeNull();
    expect(hint?.intent).toBe('winning_capture');
    expect(hint?.best.from).toBe('a1');
    expect(hint?.best.to).toBe('a5');
    expect(hint?.explanation).toContain('Torre');
  });

  it('propone escapar cuando el rey esta en jaque sin captura posible', () => {
    const hint = analyzeBestHint(KING_IN_CHECK, { depth: 4, timeBudgetMs: 600 });
    expect(hint).not.toBeNull();
    expect(hint?.intent).toBe('escape');
    expect(hint?.savedFromSquare).toBe(hint?.best.from);
    expect(hint?.explanation).toContain('casilla segura');
  });

  it('devuelve una jugada legal y una alternativa distinta', () => {
    const hint = analyzeBestHint(ROYAL_FORK, { depth: 4, timeBudgetMs: 600 });
    expect(hint).not.toBeNull();
    if (!hint) return;
    expect(hint.best.from).not.toBe(hint.best.to);
    if (hint.alternative) {
      expect(hint.alternative.san).not.toBe(hint.best.san);
      expect(hintKey(hint)).toContain(hint.best.from);
    }
  });

  it('no inventa pistas sobre posiciones inválidas o terminadas', () => {
    expect(analyzeBestHint('esto no es un fen')).toBeNull();
    expect(analyzeBestHint('8/8/8/8/8/8/8/8 w - - 0 1')).toBeNull();
    const checkmated = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
    expect(analyzeBestHint(checkmated)).toBeNull();
  });

  it('siempre devuelve una explicación en español y casillas coherentes', () => {
    const hint = analyzeBestHint(MATE_IN_ONE, { depth: 4, timeBudgetMs: 600 });
    expect(hint).not.toBeNull();
    if (!hint) return;
    expect(hint.explanation).toMatch(/[áéíóúñ]/i);
    for (const square of hint.threatSquares) {
      expect(square).toMatch(/^[a-h][1-8]$/);
    }
    expect(hint.title.length).toBeGreaterThan(4);
  });
});
