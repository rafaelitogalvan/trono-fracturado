import type { BoardSquare } from '../core/types';

export const SQUARE_STEP = 1.06;
export const TILE_SIZE = 0.96;
export const TILE_HEIGHT = 0.16;
export const BOARD_HALF_EXTENT = 4 * SQUARE_STEP;
export const BOARD_Y = 0;
export const PIECE_Y = 0.09;

const FILE_BASE = 'abcdefgh';

export function squareToWorld(square: BoardSquare): { x: number; z: number } {
  const file = FILE_BASE.indexOf(square[0]);
  const rank = Number.parseInt(square[1], 10) - 1;
  return {
    x: (file - 3.5) * SQUARE_STEP,
    z: (3.5 - rank) * SQUARE_STEP,
  };
}
