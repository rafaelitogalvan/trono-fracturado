import { Chess } from 'chess.js';
import { KING_MATE_SCORE, PIECE_VALUES } from './constants';
import { evaluateRelative } from './search/evaluation';
import {
  BISHOP,
  KING,
  KNIGHT,
  PAWN,
  Position,
  QUEEN,
  ROOK,
  moveCaptured,
  moveCastle,
  moveFrom,
  moveIsTactical,
  movePromotion,
  moveTo,
  pieceTypeOf,
  squareName,
} from './search/position';
import { ChessRuleError } from './types';
import type { MoveRequest, PromotionSymbol } from './types';

export type BotLevel = 'escudero' | 'caballero' | 'comandante' | 'granMaestre';

export interface BotProfile {
  level: BotLevel;
  label: string;
  title: string;
  rating: number;
  maxDepth: number;
  quiescenceDepth: number;
  timeBudgetMs: number;
  maxNodes: number;
  blunderWindowCp: number;
  description: string;
}

export const BOT_PROFILES: Record<BotLevel, BotProfile> = {
  escudero: {
    level: 'escudero',
    label: 'Escudero',
    title: 'Aprendiz del Alba',
    rating: 800,
    maxDepth: 2,
    quiescenceDepth: 2,
    timeBudgetMs: 250,
    maxNodes: 60_000,
    blunderWindowCp: 200,
    description: 'Duda, deja piezas colgadas y sólo ve las capturas evidentes.',
  },
  caballero: {
    level: 'caballero',
    label: 'Caballero',
    title: 'Guardián del Paso de Hierro',
    rating: 1300,
    maxDepth: 3,
    quiescenceDepth: 4,
    timeBudgetMs: 450,
    maxNodes: 180_000,
    blunderWindowCp: 80,
    description: 'Castiga errores tácticos y valora la estructura de peones.',
  },
  comandante: {
    level: 'comandante',
    label: 'Comandante',
    title: 'Señor de la Vanguardia',
    rating: 1750,
    maxDepth: 4,
    quiescenceDepth: 6,
    timeBudgetMs: 900,
    maxNodes: 450_000,
    blunderWindowCp: 30,
    description: 'Calcula planes a cuatro jugadas y explota al rey expuesto.',
  },
  granMaestre: {
    level: 'granMaestre',
    label: 'Gran Maestre',
    title: 'Estratega del Trono Fracturado',
    rating: 2150,
    maxDepth: 6,
    quiescenceDepth: 8,
    timeBudgetMs: 1800,
    maxNodes: 1_200_000,
    blunderWindowCp: 0,
    description: 'Búsqueda profunda y determinista: no regala material.',
  },
};

export const BOT_LEVELS: BotLevel[] = ['escudero', 'caballero', 'comandante', 'granMaestre'];

export interface BotIteration {
  depth: number;
  move: MoveRequest;
  san: string;
  score: number;
  pvSan: string[];
  nodes: number;
  elapsedMs: number;
  isMate: boolean;
  mateInPlies: number | null;
  rootScores: { san: string; score: number }[];
}

export interface BotSearchResult extends BotIteration {
  profile: BotProfile;
  iterations: number;
  truncated: boolean;
}

export interface BotSearchOptions {
  maxDepth?: number;
  timeBudgetMs?: number;
  maxNodes?: number;
  blunderWindowCp?: number;
}

const MAX_PLY = 64;
const INF = KING_MATE_SCORE + 1;
const MATE_THRESHOLD = KING_MATE_SCORE - MAX_PLY - 10;

const PROMOTION_SYMBOL: Record<number, PromotionSymbol> = {
  [QUEEN]: 'q',
  [ROOK]: 'r',
  [BISHOP]: 'b',
  [KNIGHT]: 'n',
};

const PIECE_VALUE_BY_TYPE: Record<number, number> = {
  [PAWN]: PIECE_VALUES.p,
  [KNIGHT]: PIECE_VALUES.n,
  [BISHOP]: PIECE_VALUES.b,
  [ROOK]: PIECE_VALUES.r,
  [QUEEN]: PIECE_VALUES.q,
  [KING]: PIECE_VALUES.k,
};

class SearchAborted extends Error {
  constructor() {
    super('search-timeout');
    this.name = 'SearchAborted';
  }
}

function toRequest(move: number): MoveRequest {
  const request: MoveRequest = {
    from: squareName(moveFrom(move)) as MoveRequest['from'],
    to: squareName(moveTo(move)) as MoveRequest['to'],
  };
  const promotion = movePromotion(move);
  if (promotion !== 0) request.promotion = PROMOTION_SYMBOL[promotion];
  return request;
}

export function assertLegalFen(fen: string): void {
  try {
    void new Chess(fen);
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'FEN inválido';
    throw new ChessRuleError(`No se puede analizar la posición: ${detail}`);
  }
}

export class BotAI {
  readonly profile: BotProfile;
  private position: Position;
  private nodes = 0;
  private deadline = 0;
  private nodeLimit = 0;
  private killers: number[][];
  private history: Int32Array;
  private pvTable: number[][];
  private readonly randomFn: () => number;

  constructor(level: BotLevel = 'caballero', random: () => number = Math.random) {
    this.profile = BOT_PROFILES[level];
    this.randomFn = random;
    this.position = new Position();
    this.killers = [];
    this.history = new Int32Array(16_384);
    this.pvTable = [];
    this.resetTables();
  }

  get level(): BotLevel {
    return this.profile.level;
  }

  search(fen: string, options: BotSearchOptions = {}): BotSearchResult | null {
    assertLegalFen(fen);
    let last: BotSearchResult | null = null;
    for (const iteration of this.iterate(fen, options)) {
      last = iteration;
    }
    return last;
  }

  async searchAsync(fen: string, options: BotSearchOptions = {}): Promise<BotSearchResult | null> {
    assertLegalFen(fen);
    let last: BotSearchResult | null = null;
    for (const iteration of this.iterate(fen, options)) {
      last = iteration;
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
      });
    }
    return last;
  }

  *iterate(
    fen: string,
    options: BotSearchOptions = {},
  ): Generator<BotSearchResult, BotSearchResult | null, void> {
    const profile = this.resolveProfile(options);
    this.position = new Position(fen);
    if (this.position.generateLegalMoves().length === 0) return null;

    this.nodes = 0;
    this.nodeLimit = profile.maxNodes;
    this.deadline = Date.now() + profile.timeBudgetMs;
    this.resetTables();
    const started = Date.now();

    let ordered = this.orderMoves(this.position.generateLegalMoves(), 0);
    let best: BotIteration = {
      depth: 0,
      move: toRequest(ordered[0]),
      san: this.san(ordered[0]),
      score: 0,
      pvSan: [this.san(ordered[0])],
      nodes: 0,
      elapsedMs: 0,
      isMate: false,
      mateInPlies: null,
      rootScores: [],
    };
    let completedDepth = 0;
    let truncated = false;

    for (let depth = 1; depth <= profile.maxDepth; depth += 1) {
      try {
        const iteration = this.searchRoot(depth, profile, ordered, started);
        best = iteration;
        completedDepth = depth;
        ordered = iteration.orderedMoves.length > 0 ? iteration.orderedMoves : ordered;
        yield { ...iteration, profile, iterations: completedDepth, truncated: false };
        if (iteration.isMate) break;
      } catch (error) {
        if (error instanceof SearchAborted) {
          truncated = true;
          break;
        }
        throw error;
      }
    }

    return { ...best, profile, iterations: completedDepth, truncated };
  }

  private searchRoot(
    depth: number,
    profile: BotProfile,
    ordered: number[],
    started: number,
  ): BotIteration & { orderedMoves: number[] } {
    let alpha = -INF;
    let bestScore = -INF;
    let bestMove = ordered[0];
    const scored: { move: number; score: number }[] = [];

    for (const move of ordered) {
      this.position.make(move);
      let score: number;
      try {
        score = -this.negamax(depth - 1, -INF, profile.blunderWindowCp > 0 ? INF : -alpha, 1, profile);
      } finally {
        this.position.unmake(move);
      }
      scored.push({ move, score });
      if (score > bestScore) {
        bestScore = score;
        bestMove = move;
        alpha = profile.blunderWindowCp > 0 ? -INF : bestScore;
        this.pvTable[0] = [move, ...this.pvTable[1]];
      }
    }

    const chosen = this.pickScored(scored, bestScore, profile);
    const pv = chosen.move === bestMove && this.pvTable[0].length > 0 ? this.pvTable[0] : [chosen.move];
    const isMate = Math.abs(chosen.score) > MATE_THRESHOLD;
    const nextOrder = [...scored]
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.move);

    return {
      depth,
      move: toRequest(chosen.move),
      san: this.san(chosen.move),
      score: chosen.score,
      pvSan: this.sanLine(pv),
      nodes: this.nodes,
      elapsedMs: Date.now() - started,
      isMate,
      mateInPlies: isMate ? Math.max(1, KING_MATE_SCORE - Math.abs(chosen.score)) : null,
      rootScores: scored.map((entry) => ({ san: this.san(entry.move), score: entry.score })),
      orderedMoves: nextOrder,
    };
  }

  private pickScored(
    scored: { move: number; score: number }[],
    bestScore: number,
    profile: BotProfile,
  ): { move: number; score: number } {
    const top = scored.reduce((acc, current) => (current.score > acc.score ? current : acc), scored[0]);
    if (profile.blunderWindowCp <= 0) return top;
    const candidates = scored.filter((entry) => entry.score >= bestScore - profile.blunderWindowCp);
    if (candidates.length <= 1) return top;
    const index = Math.min(candidates.length - 1, Math.floor(this.randomFn() * candidates.length));
    return candidates[index];
  }

  private negamax(depth: number, alpha: number, beta: number, ply: number, profile: BotProfile): number {
    if ((this.nodes & 2047) === 0 && this.shouldAbort()) throw new SearchAborted();
    this.nodes += 1;

    if (ply >= MAX_PLY - 2) return evaluateRelative(this.position);
    if (depth <= 0) return this.quiescence(alpha, beta, ply, profile.quiescenceDepth);

    const moves = this.position.generateLegalMoves();
    if (moves.length === 0) {
      return this.position.inCheck() ? -KING_MATE_SCORE + ply : 0;
    }

    let localAlpha = alpha;
    for (const move of this.orderMoves(moves, ply)) {
      this.position.make(move);
      let score: number;
      try {
        score = -this.negamax(depth - 1, -beta, -localAlpha, ply + 1, profile);
      } finally {
        this.position.unmake(move);
      }
      if (score >= beta) {
        if (moveCaptured(move) === 0) this.recordKiller(move, ply, depth);
        return beta;
      }
      if (score > localAlpha) {
        localAlpha = score;
        this.pvTable[ply] = [move, ...this.pvTable[ply + 1]];
      }
    }
    return localAlpha;
  }

  private quiescence(alpha: number, beta: number, ply: number, remaining: number): number {
    if ((this.nodes & 2047) === 0 && this.shouldAbort()) throw new SearchAborted();
    this.nodes += 1;

    const stand = evaluateRelative(this.position);
    if (remaining <= 0 || ply >= MAX_PLY - 2) return stand;
    if (stand >= beta) return beta;

    let localAlpha = alpha;
    let best = stand;
    if (stand > localAlpha) localAlpha = stand;

    const tactical = this.position.generateLegalMoves().filter((move) => moveIsTactical(move));
    if (tactical.length === 0) return best;
    tactical.sort((a, b) => this.tacticalRank(b) - this.tacticalRank(a));

    for (const move of tactical) {
      this.position.make(move);
      let score: number;
      try {
        score = -this.quiescence(-beta, -localAlpha, ply + 1, remaining - 1);
      } finally {
        this.position.unmake(move);
      }
      if (score >= beta) return beta;
      if (score > best) {
        best = score;
        if (score > localAlpha) localAlpha = score;
      }
    }
    return best;
  }

  private tacticalRank(move: number): number {
    const victim = PIECE_VALUE_BY_TYPE[moveCaptured(move)] ?? 0;
    const promotion = PIECE_VALUE_BY_TYPE[movePromotion(move)] ?? 0;
    return victim * 10 + promotion * 8;
  }

  private recordKiller(move: number, ply: number, depth: number): void {
    const killers = this.killers[ply];
    if (killers[0] !== move) {
      killers[1] = killers[0];
      killers[0] = move;
    }
    this.history[(moveFrom(move) << 7) + moveTo(move)] += depth * depth;
  }

  private orderMoves(moves: number[], ply: number): number[] {
    const ranked = moves.map((move) => ({ move, rank: this.moveRank(move, ply) }));
    ranked.sort((a, b) => b.rank - a.rank);
    return ranked.map((entry) => entry.move);
  }

  private moveRank(move: number, ply: number): number {
    let rank = 0;
    const victim = moveCaptured(move);
    if (victim !== 0) {
      rank += 10_000 + (PIECE_VALUE_BY_TYPE[victim] ?? 0) * 10;
    }
    const promotion = movePromotion(move);
    if (promotion !== 0) rank += 9_000 + (PIECE_VALUE_BY_TYPE[promotion] ?? 0);
    if (moveCastle(move) !== 0) rank += 400;
    const killers = this.killers[ply];
    if (killers && (killers[0] === move || killers[1] === move)) rank += 5_000;
    rank += this.history[(moveFrom(move) << 7) + moveTo(move)] ?? 0;
    return rank;
  }

  private shouldAbort(): boolean {
    if (this.nodes >= this.nodeLimit) return true;
    return Date.now() > this.deadline;
  }

  private san(move: number): string {
    const from = moveFrom(move);
    const to = moveTo(move);
    const piece = this.position.pieceAt(from);
    const type = piece === 0 ? PAWN : pieceTypeOf(piece);
    const letters: Record<number, string> = {
      [PAWN]: '',
      [KNIGHT]: 'N',
      [BISHOP]: 'B',
      [ROOK]: 'R',
      [QUEEN]: 'Q',
      [KING]: 'K',
    };
    const castle = moveCastle(move);
    const promotion = movePromotion(move);
    const promotionSuffix = promotion !== 0 ? `=${(PROMOTION_SYMBOL[promotion] ?? 'q').toUpperCase()}` : '';

    if (castle !== 0) {
      this.position.make(move);
      const castleCheck = this.position.inCheck();
      const castleMate = castleCheck && this.position.generateLegalMoves().length === 0;
      this.position.unmake(move);
      const base = castle === 1 ? 'O-O' : 'O-O-O';
      return castleMate ? `${base}#` : castleCheck ? `${base}+` : base;
    }

    const capture = moveCaptured(move) !== 0;
    const prefix = type === PAWN ? (capture ? String.fromCharCode(97 + (from & 7)) : '') : letters[type];
    const body = `${prefix}${capture ? 'x' : ''}${squareName(to)}${promotionSuffix}`;

    this.position.make(move);
    const check = this.position.inCheck();
    const mate = check && this.position.generateLegalMoves().length === 0;
    this.position.unmake(move);
    return `${body}${mate ? '#' : check ? '+' : ''}`;
  }

  private sanLine(moves: number[]): string[] {
    const line: string[] = [];
    const made: number[] = [];
    for (const move of moves) {
      line.push(this.san(move));
      this.position.make(move);
      made.push(move);
    }
    for (let index = made.length - 1; index >= 0; index -= 1) {
      this.position.unmake(made[index]);
    }
    return line;
  }

  private resolveProfile(options: BotSearchOptions): BotProfile {
    const base = this.profile;
    return {
      ...base,
      maxDepth: options.maxDepth ?? base.maxDepth,
      timeBudgetMs: options.timeBudgetMs ?? base.timeBudgetMs,
      maxNodes: options.maxNodes ?? base.maxNodes,
      blunderWindowCp: options.blunderWindowCp ?? base.blunderWindowCp,
    };
  }

  private resetTables(): void {
    this.killers = Array.from({ length: MAX_PLY }, () => [0, 0]);
    this.history.fill(0);
    this.pvTable = Array.from({ length: MAX_PLY }, () => [] as number[]);
  }
}

export function botFromLevel(level: BotLevel): BotAI {
  return new BotAI(level);
}
