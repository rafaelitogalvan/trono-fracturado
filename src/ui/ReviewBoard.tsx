import { useMemo } from 'react';
import type { JSX } from 'react';
import type { ReviewFrame } from '../game/review';
import { PIECE_GLYPHS } from '../core/constants';
import type { PieceColor } from '../core/types';
import { cellsFromFen } from '../game/review';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export function ReviewBoard({ fen, playerColor, move }: { fen: string; playerColor: PieceColor; move?: Pick<ReviewFrame, 'from' | 'to'> }): JSX.Element {
  const cells = useMemo(() => cellsFromFen(fen), [fen]);
  const index = useMemo(() => new Map(cells.map((cell) => [cell.square, cell])), [cells]);
  const files = playerColor === 'w' ? FILES : [...FILES].reverse();
  const ranks = playerColor === 'w' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];

  return (
    <div className="review-board" data-testid="review-board">
      {ranks.map((rank, row) =>
        files.map((file, column) => {
          const square = `${file}${rank}`;
          const piece = index.get(square);
          const light = (FILES.indexOf(file) + rank) % 2 === 0;
          const marker = square === move?.to ? 'is-to' : square === move?.from ? 'is-from' : '';
          return (
            <div key={square} className={`review-square ${light ? 'is-light' : 'is-dark'} ${marker}`}>
              {column === 0 ? <small className="review-rank" aria-hidden="true">{rank}</small> : null}
              {row === 7 ? <small className="review-file" aria-hidden="true">{file}</small> : null}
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
