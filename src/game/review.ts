import { Chess } from 'chess.js';
import type { Move } from 'chess.js';
import type { PieceColor, PieceType } from '../core/types';

export interface ReviewFrame {
  index: number;
  fen: string;
  san: string | null;
  fullmove: number;
  color: PieceColor | null;
  isCapture: boolean;
  from?: string;
  to?: string;
}

export interface ReviewCell {
  square: string;
  type: PieceType;
  color: PieceColor;
}

const FILES = 'abcdefgh';

export function cellsFromFen(fen: string): ReviewCell[] {
  const rows = fen.split(' ')[0]?.split('/') ?? [];
  const cells: ReviewCell[] = [];
  for (let row = 0; row < rows.length; row += 1) {
    const rank = 8 - row;
    let file = 0;
    for (const symbol of rows[row]) {
      if (/\d/.test(symbol)) {
        file += Number.parseInt(symbol, 10);
        continue;
      }
      const color: PieceColor = symbol === symbol.toUpperCase() ? 'w' : 'b';
      const type = symbol.toLowerCase() as PieceType;
      if (file < 8 && 'pnbrqk'.includes(type)) {
        cells.push({ square: `${FILES[file]}${rank}`, type, color });
      }
      file += 1;
    }
  }
  return cells;
}

export function fullmoveFromFen(fen: string): number {
  const parts = fen.split(' ');
  const value = Number.parseInt(parts[5] ?? '1', 10);
  return Number.isFinite(value) ? value : 1;
}

export function reviewFrames(initialFen: string, sans: string[]): ReviewFrame[] {
  const frames: ReviewFrame[] = [];
  let chess: Chess;
  try {
    chess = new Chess(initialFen);
  } catch {
    return [{ index: 0, fen: initialFen, san: null, fullmove: 1, color: null, isCapture: false }];
  }

  frames.push({
    index: 0,
    fen: chess.fen(),
    san: null,
    fullmove: fullmoveFromFen(chess.fen()),
    color: null,
    isCapture: false,
  });

  for (let position = 0; position < sans.length; position += 1) {
    const before = chess.fen();
    let move: Move | null = null;
    try {
      move = chess.move(sans[position]);
    } catch {
      move = null;
    }
    if (!move) break;
    frames.push({
      index: position + 1,
      fen: chess.fen(),
      san: move.san,
      fullmove: fullmoveFromFen(before),
      color: move.color,
      isCapture: Boolean(move.captured),
      from: move.from,
      to: move.to,
    });
  }

  return frames;
}

export function frameLabel(frame: ReviewFrame): string {
  if (!frame.san || !frame.color) return 'Posición inicial';
  return `${frame.fullmove}${frame.color === 'w' ? '.' : '...'} ${frame.san}`;
}
