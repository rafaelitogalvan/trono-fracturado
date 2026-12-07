import type { JSX } from 'react';

interface BattleLoadingOverlayProps {
  progress: number;
  ready: boolean;
  loaded: number;
  total: number;
}

export function BattleLoadingOverlay({
  progress,
  ready,
  loaded,
  total,
}: BattleLoadingOverlayProps): JSX.Element | null {
  if (ready) return null;
  const percent = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  return (
    <div className="battle-loading" role="status" aria-live="polite" aria-busy="true">
      <div className="battle-loading-panel">
        <p className="battle-loading-eyebrow">Crónicas del Trono Fracturado</p>
        <p className="battle-loading-title">Desplegando ejércitos en el campo de batalla…</p>
        <div
          className="battle-loading-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-label="Descarga de modelos de batalla"
        >
          <span className="battle-loading-fill" style={{ width: `${percent}%` }} />
        </div>
        <p className="battle-loading-hint">
          {loaded} de {total} escuadras en formación · {percent}%
        </p>
      </div>
    </div>
  );
}
