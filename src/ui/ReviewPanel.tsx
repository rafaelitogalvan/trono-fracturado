import { useMemo, useState } from 'react';
import type { JSX } from 'react';
import { useGameStore } from '../store/useGameStore';
import { frameLabel, reviewFrames } from '../game/review';
import { ReviewBoard } from './ReviewBoard';

interface ReviewPanelProps {
  onClose: () => void;
}

export function ReviewPanel({ onClose }: ReviewPanelProps): JSX.Element {
  const history = useGameStore((state) => state.history);
  const initialFen = useGameStore((state) => state.initialFen);
  const playerColor = useGameStore((state) => state.playerColor);
  const frames = useMemo(() => reviewFrames(initialFen, history.map((record) => record.san)), [history, initialFen]);
  const last = Math.max(0, frames.length - 1);
  const [rawIndex, setIndex] = useState(last);
  const index = Math.min(rawIndex, last);
  const frame = frames[index];

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Revisión de jugadas">
      <div className="modal-panel review-panel">
        <p className="modal-eyebrow">Revisión de la crónica</p>
        <h2 className="modal-title">{frameLabel(frame)}</h2>
        <ReviewBoard fen={frame.fen} playerColor={playerColor} move={frame} />
        <div className="review-controls">
          <button type="button" aria-label="Primera posición" className="ghost-button" onClick={() => setIndex(0)} disabled={index === 0}>
            ⏮
          </button>
          <button type="button" aria-label="Jugada anterior" className="ghost-button" onClick={() => setIndex((value) => Math.max(0, value - 1))} disabled={index === 0}>
            ◀
          </button>
          <span className="review-counter">
            {index + 1} / {frames.length}
          </span>
          <button
            type="button" aria-label="Jugada siguiente"
            className="ghost-button"
            onClick={() => setIndex((value) => Math.min(frames.length - 1, value + 1))}
            disabled={index >= frames.length - 1}
          >
            ▶
          </button>
          <button
            type="button" aria-label="Última posición"
            className="ghost-button"
            onClick={() => setIndex(frames.length - 1)}
            disabled={index >= frames.length - 1}
          >
            ⏭
          </button>
        </div>
        <div className="panel-actions">
          <button type="button" className="ghost-button is-primary" onClick={onClose}>
            Cerrar revisión
          </button>
        </div>
      </div>
    </div>
  );
}
