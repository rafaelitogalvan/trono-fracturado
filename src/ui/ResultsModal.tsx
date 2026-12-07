import type { JSX, ReactNode } from 'react';
import { motion } from 'framer-motion';
import { playInterfaceSound } from '../audio/useSoundBridge';
import { FACTIONS } from '../campaign/factions';
import type { GameStatus, MoveRecord, PieceColor } from '../core/types';
import { useEconomyStore } from '../store/useEconomyStore';
import { battleSummary, endReasonLabel } from './hudStatus';

interface ResultsModalProps {
  status: GameStatus;
  playerColor: PieceColor;
  history: MoveRecord[];
  onReview: () => void;
  onRematch: () => void;
  onLeave: () => void;
  children?: ReactNode;
}

function headline(status: GameStatus, playerColor: PieceColor): string {
  if (status.result === 'draw') return 'Tablas';
  const winner = status.result === 'white' ? 'w' : 'b';
  return winner === playerColor ? 'Victoria' : 'Derrota';
}

export function ResultsModal({
  status,
  playerColor,
  history,
  onReview,
  onRematch,
  onLeave,
  children,
}: ResultsModalProps): JSX.Element {
  const summary = battleSummary(history);
  const lastReward = useEconomyStore((state) => state.lastReward);
  const reward = lastReward && lastReward.kind === 'classic' ? lastReward : null;
  const winnerFaction = FACTIONS[status.winner === 'b' ? 'ash' : 'dawn'];
  const outcome = status.result === 'draw' ? 'draw' : status.winner === playerColor ? 'win' : 'loss';

  return (
    <motion.div
      className="modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-label="Resultado de la batalla"
    >
      <motion.div
        className="modal-panel results-panel battle-result"
        data-outcome={outcome}
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 160, damping: 20 }}
      >
        <h2 className="modal-title">{headline(status, playerColor)}</h2>
        <p className="results-cause">
          <span className="results-cause-tag">{endReasonLabel(status.endReason)}</span>
          <span className="battle-result-winner">{status.winner ? winnerFaction.name : 'sin vencedor'}</span>
        </p>
        <dl className="results-stats">
          <div>
            <dt>Turnos</dt>
            <dd>{summary.turns}</dd>
          </div>
          <div>
            <dt>Capturas</dt>
            <dd>{summary.captures.length}</dd>
          </div>
          <div>
            <dt>Jaques</dt>
            <dd>{summary.checks}</dd>
          </div>
        </dl>
        {reward ? <p className="results-reward">◉ +{reward.amount} monedas de oro por la victoria</p> : null}
        {children}
        <div className="panel-actions">
          <button
            type="button"
            className="ghost-button"
            onClick={() => {
              playInterfaceSound();
              onReview();
            }}
          >
            Revisar jugadas
          </button>
          <button
            type="button"
            className="ghost-button is-primary"
            onClick={() => {
              playInterfaceSound();
              onRematch();
            }}
          >
            Repetir batalla
          </button>
          <button type="button" className="ghost-button" onClick={onLeave}>
            Volver al campamento
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
