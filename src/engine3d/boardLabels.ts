import type { PieceColor } from '../core/types';
import { BOARD_HALF_EXTENT, SQUARE_STEP } from './boardLayout';

export interface BoardLabel {
  key: string;
  text: string;
  position: [number, number, number];
  rotation: [number, number, number];
}

export const LABEL_Y = 0.24;
export const LABEL_INSET = 0.38;
export const LABEL_EDGE = BOARD_HALF_EXTENT + LABEL_INSET;

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

export function boardLabels(playerColor: PieceColor): BoardLabel[] {
  const flipped = playerColor === 'b';
  const spin = flipped ? Math.PI : 0;
  const labels: BoardLabel[] = [];

  for (let index = 0; index < 8; index += 1) {
    const x = (index - 3.5) * SQUARE_STEP;
    const file = flipped ? FILES[7 - index] : FILES[index];
    labels.push({
      key: `file-near-${file}`,
      text: file,
      position: [x, LABEL_Y, LABEL_EDGE],
      rotation: [-Math.PI / 2, 0, spin],
    });
    labels.push({
      key: `file-far-${file}`,
      text: file,
      position: [x, LABEL_Y, -LABEL_EDGE],
      rotation: [-Math.PI / 2, 0, spin],
    });

    const z = (3.5 - index) * SQUARE_STEP;
    const rank = flipped ? String(8 - index) : String(index + 1);
    labels.push({
      key: `rank-right-${rank}`,
      text: rank,
      position: [LABEL_EDGE, LABEL_Y, z],
      rotation: [-Math.PI / 2, 0, spin],
    });
    labels.push({
      key: `rank-left-${rank}`,
      text: rank,
      position: [-LABEL_EDGE, LABEL_Y, z],
      rotation: [-Math.PI / 2, 0, spin],
    });
  }

  return labels;
}
