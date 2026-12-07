import { Chess } from 'chess.js';
import { BotAI } from './BotAI';
import type { BotSearchResult } from './BotAI';
import { PIECE_VALUES } from './constants';
import type { BoardSquare, PieceColor, PieceType } from './types';

export type HintIntent =
  | 'checkmate'
  | 'check'
  | 'fork'
  | 'winning_capture'
  | 'escape'
  | 'castling'
  | 'promotion'
  | 'development';

export interface HintMove {
  from: BoardSquare;
  to: BoardSquare;
  san: string;
  promotion?: string;
}

export interface TacticalHint {
  best: HintMove;
  alternative: HintMove | null;
  intent: HintIntent;
  title: string;
  explanation: string;
  threatSquares: BoardSquare[];
  savedFromSquare: BoardSquare | null;
  score: number;
  mateInPlies: number | null;
}

export interface HintOptions {
  depth?: number;
  timeBudgetMs?: number;
}

const PIECE_NAME: Record<PieceType, string> = {
  p: 'Peón',
  n: 'Caballo',
  b: 'Alfil',
  r: 'Torre',
  q: 'Dama',
  k: 'Rey',
};

const SQUARE_LIST = 'abcdefgh';

function withSide(fen: string, color: PieceColor): string {
  const fields = fen.split(' ');
  fields[1] = color;
  fields[2] = '-';
  fields[3] = '-';
  fields[4] = '0';
  fields[5] = '1';
  return fields.join(' ');
}

function targetSquaresAttackedBy(fen: string, square: BoardSquare, color: PieceColor): BoardSquare[] {
  try {
    const probe = new Chess(withSide(fen, color));
    const moves = probe.moves({ square, verbose: true });
    return moves.map((move) => move.to as BoardSquare);
  } catch {
    return [];
  }
}

function attackersOf(fen: string, square: BoardSquare, byColor: PieceColor): BoardSquare[] {
  try {
    const probe = new Chess(withSide(fen, byColor));
    const moves = probe.moves({ verbose: true });
    return moves.filter((move) => move.to === square).map((move) => move.from as BoardSquare);
  } catch {
    return [];
  }
}

function isDefended(fen: string, square: BoardSquare, color: PieceColor): boolean {
  return attackersOf(fen, square, color).length > 0;
}

function pieceAt(fen: string, square: BoardSquare): { type: PieceType; color: PieceColor } | null {
  try {
    const probe = new Chess(fen);
    const piece = probe.get(square);
    return piece ? { type: piece.type as PieceType, color: piece.color as PieceColor } : null;
  } catch {
    return null;
  }
}

function sortSquares(squares: BoardSquare[]): BoardSquare[] {
  return [...new Set(squares)].sort((a, b) => {
    const fileDelta = SQUARE_LIST.indexOf(a[0]) - SQUARE_LIST.indexOf(b[0]);
    return fileDelta !== 0 ? fileDelta : a[1].localeCompare(b[1]);
  });
}

function describeList(squares: BoardSquare[]): string {
  if (squares.length <= 1) return squares[0] ?? '';
  return `${squares.slice(0, -1).join(', ')} y ${squares[squares.length - 1]}`;
}

interface Classification {
  intent: HintIntent;
  title: string;
  explanation: string;
  threatSquares: BoardSquare[];
  savedFromSquare: BoardSquare | null;
}

function classify(
  fenBefore: string,
  fenAfter: string,
  move: HintMove,
  mover: PieceColor,
  captured: { type: PieceType; square: BoardSquare } | null,
  isCastling: boolean,
  isPromotion: boolean,
  isCheck: boolean,
  isCheckmate: boolean,
  mateInPlies: number | null,
): Classification {
  const enemy: PieceColor = mover === 'w' ? 'b' : 'w';
  const movedPiece = pieceAt(fenAfter, move.to);
  const pieceName = movedPiece ? PIECE_NAME[movedPiece.type] : 'pieza';
  const threatened = pieceAt(fenAfter, move.to)
    ? targetSquaresAttackedBy(fenAfter, move.to, mover).filter((square) => {
        const occupant = pieceAt(fenAfter, square);
        return occupant !== null && occupant.color === enemy;
      })
    : [];
  const threatSquares = sortSquares(threatened).slice(0, 4);

  if (isCheckmate) {
    const distance = mateInPlies !== null ? Math.max(1, Math.ceil(mateInPlies / 2)) : 1;
    return {
      intent: 'checkmate',
      title: distance <= 1 ? 'Jaque mate en 1: corona la victoria' : `Mate forzado en ${distance}`,
      explanation: `${pieceName} a ${move.to} cierra todas las salidas del rey rival. Es mate: la partida termina aquí.`,
      threatSquares,
      savedFromSquare: null,
    };
  }

  if (captured) {
    const attackerValue = movedPiece ? PIECE_VALUES[movedPiece.type] : 0;
    const capturedValue = PIECE_VALUES[captured.type];
    const defended = isDefended(fenAfter, move.to, enemy);
    if (capturedValue >= attackerValue || !defended) {
      return {
        intent: 'winning_capture',
        title: defended ? 'Captura ganadora' : 'Captura limpia',
        explanation: defended
          ? `Eliminas al ${PIECE_NAME[captured.type]} de ${captured.square} cambiando material a tu favor.`
          : `Eliminas al ${PIECE_NAME[captured.type]} de ${captured.square} sin defensa: material gratis.`,
        threatSquares,
        savedFromSquare: null,
      };
    }
  }

  if (threatSquares.length >= 2) {
    const names = threatSquares
      .map((square) => {
        const piece = pieceAt(fenAfter, square);
        return piece ? `${PIECE_NAME[piece.type]} en ${square}` : square;
      })
      .join(' y ');
    return {
      intent: 'fork',
      title: 'Ataque doble (tenedor)',
      explanation: `Tu ${pieceName} en ${move.to} amenaza a ${names} a la vez: el rival solo podrá salvar una.`,
      threatSquares,
      savedFromSquare: null,
    };
  }

  const wasAttacked = attackersOf(fenBefore, move.from, enemy).length > 0;
  const stillAttacked = attackersOf(fenAfter, move.to, enemy).length > 0;
  if (wasAttacked && !stillAttacked && !captured) {
    return {
      intent: 'escape',
      title: 'Defensa crítica',
      explanation: `Salvas tu ${pieceName} amenazado en ${move.from} retirándolo a una casilla segura (${move.to}).`,
      threatSquares,
      savedFromSquare: move.from,
    };
  }

  if (isCastling) {
    return {
      intent: 'castling',
      title: 'Seguridad del Rey: enroque',
      explanation: `Enrocas y pones el rey a resguardo mientras la torre entra en juego (${move.san}).`,
      threatSquares,
      savedFromSquare: null,
    };
  }

  if (isPromotion) {
    return {
      intent: 'promotion',
      title: 'Coronación decisiva',
      explanation: `Tu peón corona en ${move.to} y se convierte en una pieza mayor: ventaja material inmediata.`,
      threatSquares,
      savedFromSquare: null,
    };
  }

  if (isCheck) {
    return {
      intent: 'check',
      title: 'Jaque incómodo',
      explanation: `${move.san} pone al rey rival en jaque y te cede la iniciativa: obliga a responder.`,
      threatSquares,
      savedFromSquare: null,
    };
  }

  return {
    intent: 'development',
    title: 'Mejora posicional',
    explanation: threatSquares.length === 1
      ? `${pieceName} a ${move.to} gana espacio y presiona ${describeList(threatSquares)}.`
      : `${pieceName} a ${move.to} mejora tu posición y controla casillas clave del centro.`,
    threatSquares,
    savedFromSquare: null,
  };
}

function isPlayable(fen: string): boolean {
  try {
    const position = new Chess(fen);
    return !position.isGameOver();
  } catch {
    return false;
  }
}

function searchOptions(options: HintOptions): { maxDepth: number; timeBudgetMs: number; maxNodes: number } {
  return {
    maxDepth: options.depth ?? 4,
    timeBudgetMs: options.timeBudgetMs ?? 900,
    maxNodes: 400_000,
  };
}

export function buildHint(fen: string, result: BotSearchResult): TacticalHint | null {
  let position: Chess;
  try {
    position = new Chess(fen);
  } catch {
    return null;
  }
  const mover = position.turn() as PieceColor;

  const from = result.move.from as BoardSquare;
  const to = result.move.to as BoardSquare;
  const best: HintMove = { from, to, san: result.san };
  if (result.move.promotion) best.promotion = result.move.promotion;

  const alternativeSan = result.rootScores.find((entry) => entry.san !== result.san)?.san ?? null;
  let alternative: HintMove | null = null;
  if (alternativeSan) {
    const probe = new Chess(fen);
    try {
      const played = probe.move(alternativeSan);
      if (played) {
        alternative = { from: played.from as BoardSquare, to: played.to as BoardSquare, san: played.san };
        if (played.promotion) alternative.promotion = played.promotion;
      }
    } catch {
      alternative = null;
    }
  }

  const before = pieceAt(fen, to);
  const captured = before && before.color !== mover ? { type: before.type, square: to } : null;

  const applied = new Chess(fen);
  let isCastling = false;
  let isPromotion = false;
  let isCheck = false;
  let isCheckmate = false;
  try {
    const played = applied.move({ from, to, promotion: result.move.promotion ?? 'q' });
    if (!played) return null;
    isCastling = played.flags.includes('k') || played.flags.includes('q');
    isPromotion = Boolean(played.promotion);
    isCheck = applied.isCheck();
    isCheckmate = applied.isCheckmate();
  } catch {
    return null;
  }

  const fenAfter = applied.fen();
  const classification = classify(
    fen,
    fenAfter,
    best,
    mover,
    captured,
    isCastling,
    isPromotion,
    isCheck,
    isCheckmate,
    result.mateInPlies,
  );

  return {
    best,
    alternative,
    intent: classification.intent,
    title: classification.title,
    explanation: classification.explanation,
    threatSquares: classification.threatSquares,
    savedFromSquare: classification.savedFromSquare,
    score: result.score,
    mateInPlies: result.mateInPlies,
  };
}

export function analyzeBestHint(fen: string, options: HintOptions = {}): TacticalHint | null {
  if (!isPlayable(fen)) return null;
  const engine = new BotAI('granMaestre');
  const result = engine.search(fen, searchOptions(options));
  return result ? buildHint(fen, result) : null;
}

export async function analyzeBestHintAsync(fen: string, options: HintOptions = {}): Promise<TacticalHint | null> {
  if (!isPlayable(fen)) return null;
  const engine = new BotAI('granMaestre');
  const result = await engine.searchAsync(fen, searchOptions(options));
  return result ? buildHint(fen, result) : null;
}

export function hintKey(hint: TacticalHint): string {
  return `${hint.best.from}${hint.best.to}${hint.best.san}`;
}
