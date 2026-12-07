import type { JSX } from 'react';
import { playInterfaceSound } from '../audio/useSoundBridge';
import type { CameraMode } from '../core/types';
import { useGameStore } from '../store/useGameStore';
import { dockAction } from './hudStatus';

const CAMERA_LABELS: Record<CameraMode, string> = {
  tactical: 'Táctica 45°',
  topdown: 'Cenital',
  orbital: 'Libre',
};

interface BattleDockProps {
  view: 'diorama' | 'board2d';
  onToggleView: () => void;
  onPause: () => void;
  onLeave: () => void;
}

export function BattleDock({ view, onToggleView, onPause, onLeave }: BattleDockProps): JSX.Element {
  const cameraMode = useGameStore((state) => state.cameraMode);
  const setCameraMode = useGameStore((state) => state.setCameraMode);
  const isResolving = useGameStore((state) => state.isResolving);
  const skipCinematics = useGameStore((state) => state.skipCinematics);
  const showEmblems = useGameStore((state) => state.showEmblems);
  const toggleEmblems = useGameStore((state) => state.toggleEmblems);
  const status = useGameStore((state) => state.status);
  const action = dockAction(isResolving);

  return (
    <nav className="battle-dock" aria-label="Controles de batalla">
      <div className="dock-group dock-cameras">
        {(Object.keys(CAMERA_LABELS) as CameraMode[]).map((camera) => (
          <button
            type="button"
            key={camera}
            className={`dock-button ${camera === cameraMode ? 'is-active' : ''}`}
            aria-pressed={camera === cameraMode}
            disabled={view === 'board2d'}
            onClick={() => {
              setCameraMode(camera);
            }}
          >
            {CAMERA_LABELS[camera]}
          </button>
        ))}
      </div>

      <div className="dock-group">
        <button type="button" className={`dock-button ${view === 'board2d' ? 'is-active' : ''}`} aria-pressed={view === 'board2d'} onClick={onToggleView}>
          {view === 'board2d' ? 'Diorama 3D' : 'Vista 2D'}
        </button>
        <button
          type="button"
          className={`dock-button ${showEmblems ? 'is-active' : ''}`}
          aria-pressed={showEmblems}
          onClick={toggleEmblems}
          title="Emblemas de clase (E)"
        >
          Emblemas
        </button>
        {action.kind === 'skip' ? (
          <button type="button" className="dock-button is-warn" title={action.title} onClick={skipCinematics}>
            {action.label}
          </button>
        ) : (
          <button type="button" className="dock-button" onClick={onPause} title={action.title}>
            {action.label}
          </button>
        )}
        <button
          type="button"
          className="dock-button dock-leave"
          disabled={status.isGameOver}
          onClick={() => {
            playInterfaceSound();
            onLeave();
          }}
        >
          Campamento
        </button>
      </div>
    </nav>
  );
}
