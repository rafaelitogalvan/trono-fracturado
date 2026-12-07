import type { BoardSquare, PieceColor, PieceType } from './types';

export const BOARD_FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
export const BOARD_RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;

export const PIECE_VALUES: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 0,
};

export const KING_MATE_SCORE = 100_000;

export const PIECE_NAMES_ES: Record<PieceType, string> = {
  p: 'Peón',
  n: 'Caballo',
  b: 'Alfil',
  r: 'Torre',
  q: 'Dama',
  k: 'Rey',
};

export const PIECE_GLYPHS: Record<PieceColor, Record<PieceType, string>> = {
  w: { p: '♙', n: '♘', b: '♗', r: '♖', q: '♕', k: '♔' },
  b: { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' },
};

export const PROMOTION_CHOICES = ['q', 'r', 'b', 'n'] as const;

export const FILES = BOARD_FILES;

export function isBoardSquare(value: string): value is BoardSquare {
  return /^[a-h][1-8]$/.test(value);
}

export function fileIndex(square: BoardSquare): number {
  return square.charCodeAt(0) - 97;
}

export function rankIndex(square: BoardSquare): number {
  return square.charCodeAt(1) - 49;
}

export function squareFromCoords(file: number, rank: number): BoardSquare {
  return `${String.fromCharCode(97 + file)}${String.fromCharCode(49 + rank)}` as BoardSquare;
}

export function oppositeColor(color: PieceColor): PieceColor {
  return color === 'w' ? 'b' : 'w';
}

export function mirrorSquare(square: BoardSquare): BoardSquare {
  return squareFromCoords(7 - fileIndex(square), 7 - rankIndex(square));
}

export function allSquares(): BoardSquare[] {
  const squares: BoardSquare[] = [];
  for (let rank = 0; rank < 8; rank += 1) {
    for (let file = 0; file < 8; file += 1) {
      squares.push(squareFromCoords(file, rank));
    }
  }
  return squares;
}

export const PIECE_ORDER: PieceType[] = ['k', 'q', 'r', 'b', 'n', 'p'];
