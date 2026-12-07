import { useMemo } from 'react';
import type { JSX } from 'react';
import { PIECE_GLYPHS } from '../core/constants';
import type { PieceColor } from '../core/types';
import { cellsFromFen } from '../game/review';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export function ReviewBoard({ fen, playerColor }: { fen: string; playerColor: PieceColor }): JSX.Element {
  const cells = useMemo(() => cellsFromFen(fen), [fen]);
  const index = useMemo(() => new Map(cells.map((cell) => [cell.square, cell])), [cells]);
  const files = playerColor === 'w' ? FILES : [...FILES].reverse();
  const ranks = playerColor === 'w' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];

  return (
    <div className="review-board" data-testid="review-board">
      {ranks.map((rank) =>
        files.map((file) => {
          const square = `${file}${rank}`;
          const piece = index.get(square);
          const light = (FILES.indexOf(file) + rank) % 2 === 0;
          return (
            <div key={square} className={`review-square ${light ? 'is-light' : 'is-dark'}`}>
              {piece ? (
                <span className={`review-glyph is-${piece.color}`}>{PIECE_GLYPHS[piece.color][piece.type]}</span>
              ) : null}
            </div>
          );
        }),
      )}
    </div>
  );
}
