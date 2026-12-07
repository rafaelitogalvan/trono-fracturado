import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, BOT_PROFILES, BotAI } from '../BotAI';

const MATE_IN_ONE = '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1';
const FREE_QUEEN = '4k3/8/8/8/3q4/5N2/8/4K3 w - - 0 1';
const ROOK_TRAP = '4k3/8/2p5/3n4/8/8/8/3RK3 w - - 0 1';

describe('BotAI · minimax con poda alfa-beta', () => {
  it('ofrece cuatro niveles con perfiles completos', () => {
    expect(BOT_LEVELS).toHaveLength(4);
    for (const level of BOT_LEVELS) {
      const profile = BOT_PROFILES[level];
      expect(profile.maxDepth).toBeGreaterThanOrEqual(2);
      expect(profile.timeBudgetMs).toBeGreaterThan(0);
      expect(profile.label.length).toBeGreaterThan(2);
    }
    expect(BOT_PROFILES.granMaestre.maxDepth).toBeGreaterThan(BOT_PROFILES.escudero.maxDepth);
  });

  it('encuentra mate en una jugada y lo reporta', () => {
    for (const level of BOT_LEVELS) {
      const bot = new BotAI(level);
      const result = bot.search(MATE_IN_ONE, { timeBudgetMs: 2000 });
      expect(result).not.toBeNull();
      expect(result?.move).toEqual({ from: 'a1', to: 'a8' });
      expect(result?.san).toBe('Ra8#');
      expect(result?.isMate).toBe(true);
      expect(result?.mateInPlies).toBe(1);
      expect(result?.score).toBeGreaterThan(90_000);
    }
  });

  it('captura la dama indefensa en todos los niveles', () => {
    for (const level of BOT_LEVELS) {
      const bot = new BotAI(level);
      const result = bot.search(FREE_QUEEN, { timeBudgetMs: 2000 });
      expect(result?.move).toEqual({ from: 'f3', to: 'd4' });
      expect(result?.score).toBeGreaterThan(250);
    }
  });

  it('no regala material en nivel Gran Maestre', () => {
    const bot = new BotAI('granMaestre');
    const result = bot.search(ROOK_TRAP, { timeBudgetMs: 2500 });
    expect(result).not.toBeNull();
    expect(result?.move.to).not.toBe('d5');
  });

  it('es determinista en el nivel más alto', () => {
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
    const first = new BotAI('granMaestre').search(fen, { timeBudgetMs: 2500, maxDepth: 3 });
    const second = new BotAI('granMaestre').search(fen, { timeBudgetMs: 2500, maxDepth: 3 });
    expect(first?.move).toEqual(second?.move);
  });

  it('respeta el presupuesto de tiempo y de nodos', () => {
    const bot = new BotAI('granMaestre');
    const started = Date.now();
    const result = bot.search('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', {
      timeBudgetMs: 400,
      maxNodes: 20_000,
    });
    const elapsed = Date.now() - started;
    expect(result).not.toBeNull();
    expect(elapsed).toBeLessThan(3000);
    expect(result?.nodes).toBeLessThanOrEqual(40_000);
  });

  it('devuelve null cuando no hay jugadas legales', () => {
    const bot = new BotAI('caballero');
    expect(bot.search('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).toBeNull();
  });

  it('rechaza FEN inválidos con ChessRuleError', () => {
    const bot = new BotAI('caballero');
    expect(() => bot.search('posicion-invalida')).toThrow();
  });

  it('entrega la línea principal (PV) en notación algebraica', () => {
    const bot = new BotAI('comandante');
    const result = bot.search('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', {
      maxDepth: 3,
      timeBudgetMs: 2500,
    });
    expect(result?.pvSan.length).toBeGreaterThan(0);
    expect(result?.pvSan[0]).toBe(result?.san);
    expect(result?.depth).toBe(3);
  });

  it('emite iteraciones crecientes en modo asíncrono', async () => {
    const bot = new BotAI('caballero');
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
    const searchOptions = { timeBudgetMs: 2500 };
    const depths: number[] = [];
    for await (const iteration of bot.iterate(fen, searchOptions)) {
      depths.push(iteration.iterations);
    }
    expect(depths.length).toBeGreaterThan(0);
    expect(depths[depths.length - 1]).toBe(BOT_PROFILES.caballero.maxDepth);
    const result = await bot.searchAsync(fen, searchOptions);
    expect(result).not.toBeNull();
  });

  it('prefiere la captura de mayor valor entre dos opciones', () => {
    const bot = new BotAI('granMaestre');
    const result = bot.search('6k1/8/8/3n4/8/8/3R4/3R2K1 w - - 0 1', { timeBudgetMs: 2000 });
    expect(result?.move.to).toBe('d5');
    expect(result?.score).toBeGreaterThan(250);
    const ranked = [...(result?.rootScores ?? [])].sort((a, b) => b.score - a.score);
    expect(ranked[0]?.san).toBe('Rxd5');
  });
});
