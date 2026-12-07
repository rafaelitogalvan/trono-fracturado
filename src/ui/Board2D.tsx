import { useMemo } from 'react';
import type { JSX } from 'react';
import { PIECE_GLYPHS } from '../core/constants';
import type { BoardPiece, BoardSquare, LegalTarget } from '../core/types';
import { useGameStore } from '../store/useGameStore';

interface SquareView {
  square: BoardSquare;
  light: boolean;
  file: number;
  rank: number;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function buildSquares(): SquareView[] {
  const squares: SquareView[] = [];
  for (let rank = 8; rank >= 1; rank -= 1) {
    for (let file = 0; file < 8; file += 1) {
      const square = `${FILES[file]}${rank}` as BoardSquare;
      squares.push({ square, light: (file + rank) % 2 === 1, file, rank });
    }
  }
  return squares;
}

export function Board2D(): JSX.Element {
  const board = useGameStore((state) => state.board);
  const selected = useGameStore((state) => state.selected);
  const legalTargets = useGameStore((state) => state.legalTargets);
  const lastMove = useGameStore((state) => state.lastMove);
  const activeHint = useGameStore((state) => state.activeHint);
  const hint = useGameStore((state) => state.hintArrows);
  const turn = useGameStore((state) => state.turn);
  const inCheck = useGameStore((state) => state.status.inCheck);
  const playerColor = useGameStore((state) => state.playerColor);
  const isResolving = useGameStore((state) => state.isResolving);
  const selectSquare = useGameStore((state) => state.selectSquare);

  const squares = useMemo(() => buildSquares(), []);
  const piecesBySquare = useMemo(() => {
    const map = new Map<BoardSquare, BoardPiece>();
    for (const piece of board) map.set(piece.square, piece);
    return map;
  }, [board]);

  const kingSquare = useMemo(() => {
    if (!inCheck) return null;
    const king = board.find((piece) => piece.type === 'k' && piece.color === turn);
    return king ? king.square : null;
  }, [board, inCheck, turn]);

  const flipped = playerColor === 'b';
  const ordered = flipped ? [...squares].reverse() : squares;

  return (
    <div className={`board-frame ${flipped ? 'is-flipped' : ''} ${isResolving ? 'is-busy' : ''}`}>
      <div className="board-grid" role="grid" aria-label="Tablero de ajedrez">
        {ordered.map((view) => {
          const piece = piecesBySquare.get(view.square);
          const target: LegalTarget | undefined = legalTargets.find(
            (candidate) => candidate.square === view.square,
          );
          const isSelected = selected === view.square;
          const isRecent = lastMove?.from === view.square || lastMove?.to === view.square;
          const classes = [
            'square',
            view.light ? 'square-light' : 'square-dark',
            isSelected ? 'is-selected' : '',
            isRecent ? 'is-last' : '',
            hint?.from === view.square ? 'is-hint-origin' : '',
            hint?.to === view.square ? 'is-hint-destination' : '',
            activeHint?.threatSquares.includes(view.square) ? 'is-hint-threat' : '',
            activeHint?.savedFromSquare === view.square ? 'is-hint-saved' : '',
            kingSquare === view.square ? 'is-check' : '',
            target ? (target.kind === 'capture' ? 'is-target-capture' : 'is-target') : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <button
              type="button"
              key={view.square}
              className={classes}
              onClick={() => {
                selectSquare(view.square);
              }}
              aria-label={`${view.square}${piece ? ` ${piece.type}` : ''}`}
            >
              {view.file === 0 ? <span className="coord coord-rank">{view.rank}</span> : null}
              {view.rank === 1 ? <span className="coord coord-file">{FILES[view.file]}</span> : null}
              {target ? <span className="rune-ring" aria-hidden="true" /> : null}
              {piece ? (
                <span className={`piece piece-${piece.color}`} data-type={piece.type}>
                  {PIECE_GLYPHS[piece.color][piece.type]}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
