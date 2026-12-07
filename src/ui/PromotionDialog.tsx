import type { JSX } from 'react';
import { PIECE_NAMES_ES } from '../core/constants';
import type { PromotionSymbol } from '../core/types';
import { useGameStore } from '../store/useGameStore';

const CHOICES: { symbol: PromotionSymbol; glyph: string }[] = [
  { symbol: 'q', glyph: '♛' },
  { symbol: 'r', glyph: '♜' },
  { symbol: 'b', glyph: '♝' },
  { symbol: 'n', glyph: '♞' },
];

export function PromotionDialog(): JSX.Element | null {
  const pending = useGameStore((state) => state.pendingPromotion);
  const turn = useGameStore((state) => state.turn);
  const resolvePromotion = useGameStore((state) => state.resolvePromotion);
  const cancelPromotion = useGameStore((state) => state.cancelPromotion);

  if (!pending) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Coronación">
      <div className="modal-panel">
        <p className="modal-eyebrow">El peón alcanza la octava fila</p>
        <h2 className="modal-title">Coronación en {pending.to}</h2>
        <p className="modal-copy">Elige la forma que tomará tu guerrero ante el trono.</p>
        <div className="promotion-options">
          {CHOICES.map((choice) => (
            <button
              type="button"
              key={choice.symbol}
              className={`promotion-button piece-${turn}`}
              onClick={() => {
                resolvePromotion(choice.symbol);
              }}
            >
              <span className="promotion-glyph">{choice.glyph}</span>
              <span className="promotion-name">{PIECE_NAMES_ES[choice.symbol]}</span>
            </button>
          ))}
        </div>
        <button type="button" className="ghost-button" onClick={cancelPromotion}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
