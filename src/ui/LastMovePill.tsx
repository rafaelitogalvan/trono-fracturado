import type { JSX } from 'react';
import { useGameStore } from '../store/useGameStore';
import { lastMoveLabel } from './hudStatus';

export function LastMovePill(): JSX.Element {
  const lastMove = useGameStore((state) => state.lastMove);
  const isResolving = useGameStore((state) => state.isResolving);

  return (
    <div className={`last-move-pill ${isResolving ? 'is-busy' : ''}`} aria-live="polite">
      <span className="last-move-eyebrow">Última jugada</span>
      <span className="last-move-san">{lastMoveLabel(lastMove)}</span>
      {lastMove?.isCapture && lastMove.capturedPieceName ? (
        <span className="last-move-detail">derriba {lastMove.capturedPieceName}</span>
      ) : null}
    </div>
  );
}
