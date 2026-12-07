import type { JSX } from 'react';
import { playInterfaceSound } from '../audio/useSoundBridge';
import { useGameStore } from '../store/useGameStore';

interface PauseMenuProps {
  onResume: () => void;
  onSettings: () => void;
  onLeave: () => void;
}

export function PauseMenu({ onResume, onSettings, onLeave }: PauseMenuProps): JSX.Element {
  const resign = useGameStore((state) => state.resign);
  const rematch = useGameStore((state) => state.rematch);
  const status = useGameStore((state) => state.status);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Pausa">
      <div className="modal-panel pause-panel">
        <p className="modal-eyebrow">El campo contiene el aliento</p>
        <h2 className="modal-title">Pausa</h2>
        <p className="modal-copy">La batalla queda suspendida y tu crónica se guarda sola.</p>
        <div className="panel-actions panel-actions-stack">
          <button type="button" className="ghost-button is-primary" onClick={onResume}>
            Continuar (Esc)
          </button>
          <button
            type="button"
            className="ghost-button"
            onClick={() => {
              playInterfaceSound();
              onSettings();
            }}
          >
            Ajustes
          </button>
          <button
            type="button"
            className="ghost-button"
            onClick={() => {
              playInterfaceSound();
              rematch();
              onResume();
            }}
          >
            Repetir batalla
          </button>
          <button
            type="button"
            className="ghost-button is-danger"
            disabled={status.isGameOver}
            onClick={() => {
              resign();
              onResume();
            }}
          >
            Rendirse
          </button>
          <button type="button" className="ghost-button" onClick={onLeave}>
            Volver al campamento
          </button>
        </div>
      </div>
    </div>
  );
}
