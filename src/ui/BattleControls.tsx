import type { JSX } from 'react';
import { useGameStore } from '../store/useGameStore';
import { GameIcon } from './GameIcon';

export function BattleControls({ onSettings }: { onSettings: () => void }): JSX.Element {
  const turn = useGameStore((state) => state.turn);
  const playerColor = useGameStore((state) => state.playerColor);
  const searching = useGameStore((state) => state.hintPending);
  const hint = useGameStore((state) => state.hintArrows);
  const requestHint = useGameStore((state) => state.requestHint);
  const resolving = useGameStore((state) => state.isResolving);
  const thinking = useGameStore((state) => state.isThinking);
  const finished = useGameStore((state) => state.status.isGameOver);
  const historyLength = useGameStore((state) => state.history.length);
  const undo = useGameStore((state) => state.undoMove);
  const skip = useGameStore((state) => state.skipCinematics);
  return (
    <nav className="field-controls" aria-label="Controles de batalla">
      <button type="button" className="field-icon" aria-label="Deshacer jugada" title="Deshacer jugada"
        disabled={!historyLength || resolving || thinking || finished} onClick={undo}><GameIcon name="undo" /></button>
      <button type="button" className="field-icon" aria-label="Mostrar jugada sugerida" title="Mostrar jugada sugerida"
        disabled={turn !== playerColor || resolving || thinking || searching || finished} aria-pressed={!!hint}
        onClick={() => { void requestHint(); }}><GameIcon name="hint" /></button>
      {resolving ? (
        <button type="button" className="field-icon" aria-label="Saltar animación" title="Saltar animación"
          onClick={skip}><GameIcon name="skip" /></button>
      ) : null}
      <button type="button" className="field-icon" aria-label="Ajustes" title="Ajustes (Esc)"
        onClick={onSettings}><GameIcon name="settings" /></button>
    </nav>
  );
}
