import { useState } from 'react';
import type { JSX } from 'react';
import { motion } from 'framer-motion';
import { playInterfaceSound } from '../audio/useSoundBridge';
import { getChapter } from '../campaign/chapters';
import { BOT_LEVELS, BOT_PROFILES } from '../core/BotAI';
import type { BotLevel } from '../core/BotAI';
import { PIECE_GLYPHS, PIECE_NAMES_ES } from '../core/constants';
import type { MoveRecord } from '../core/types';
import { useGameStore } from '../store/useGameStore';

function groupMoves(history: MoveRecord[]): { fullmove: number; white?: MoveRecord; black?: MoveRecord }[] {
  const rows: { fullmove: number; white?: MoveRecord; black?: MoveRecord }[] = [];
  for (const record of history) {
    const last = rows[rows.length - 1];
    if (record.color === 'w' || !last || last.fullmove !== record.fullmove) {
      rows.push({
        fullmove: record.fullmove,
        white: record.color === 'w' ? record : undefined,
        black: record.color === 'b' ? record : undefined,
      });
    } else {
      last.black = record;
    }
  }
  return rows;
}

interface BattlePanelProps {
  onCollapse: () => void;
}

export function BattlePanel({ onCollapse }: BattlePanelProps): JSX.Element {
  const history = useGameStore((state) => state.history);
  const difficulty = useGameStore((state) => state.difficulty);
  const isThinking = useGameStore((state) => state.isThinking);
  const isResolving = useGameStore((state) => state.isResolving);
  const mode = useGameStore((state) => state.mode);
  const mission = useGameStore((state) => state.mission);
  const status = useGameStore((state) => state.status);
  const battleLog = useGameStore((state) => state.battleLog);
  const setDifficulty = useGameStore((state) => state.setDifficulty);
  const undoMove = useGameStore((state) => state.undoMove);
  const hint = useGameStore((state) => state.hint);
  const [advice, setAdvice] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(true);

  const rows = groupMoves(history);
  const profile = BOT_PROFILES[difficulty];
  const chapter = mode === 'campaign' ? getChapter(mission?.chapterId ?? null) : null;
  const balance = status.materialBalance;
  const morale = Math.round(50 + (Math.max(-1000, Math.min(1000, balance)) / 1000) * 50);

  return (
    <aside className="battle-panel" aria-label="Crónica de la batalla">
      <div className="panel-head">
        <span className="panel-title">Crónica de la batalla</span>
        <button type="button" className="icon-button" aria-label="Cerrar crónica" onClick={onCollapse}>
          ✕
        </button>
      </div>

      <section className="panel-block">
        <div className="morale">
          <span className="morale-label">Moral del ejército</span>
          <div className="morale-track">
            <motion.div className="morale-fill" animate={{ width: `${morale}%` }} transition={{ type: 'spring', stiffness: 90, damping: 18 }} />
            <span className="morale-tick" />
          </div>
          <span className="morale-value">
            {balance > 0 ? '+' : ''}
            {(balance / 100).toFixed(1)}
          </span>
        </div>
        {battleLog.length > 0 ? (
          <p className="panel-hint captured-row">
            {battleLog.slice(-8).map((record) => (
              <span key={`${record.index}-${record.san}`} className="captured-token" title={`${record.pieceName} toma ${record.capturedPieceName ?? 'una pieza'}`}>
                {record.capturedPiece
                  ? PIECE_GLYPHS[record.color === 'w' ? 'b' : 'w'][record.capturedPiece]
                  : '×'}
              </span>
            ))}
            <span className="captured-count">{battleLog.length} piezas caídas</span>
          </p>
        ) : (
          <p className="panel-hint">Aún no corre sangre sobre el tablero.</p>
        )}
      </section>

      {chapter ? (
        <section className="panel-block">
          <h3 className="panel-title">Objetivo del capítulo</h3>
          <p className="panel-hint">
            <strong>{chapter.objective.label}</strong> · {chapter.objective.description}
          </p>
        </section>
      ) : (
        <section className="panel-block">
          <h3 className="panel-title">Comandancia rival</h3>
          <div className="difficulty-grid">
            {BOT_LEVELS.map((level: BotLevel) => {
              const item = BOT_PROFILES[level];
              return (
                <button
                  type="button"
                  key={level}
                  className={`difficulty-card ${level === difficulty ? 'is-active' : ''}`}
                  onClick={() => {
                    setDifficulty(level);
                  }}
                >
                  <span className="difficulty-label">{item.label}</span>
                  <span className="difficulty-rating">ELO {item.rating}</span>
                </button>
              );
            })}
          </div>
          <p className="panel-hint">{profile.description}</p>
        </section>
      )}

      <section className="panel-block panel-block-grow">
        <button
          type="button"
          className="panel-toggle"
          aria-expanded={historyOpen}
          onClick={() => {
            setHistoryOpen((value) => !value);
          }}
        >
          <span className="panel-title">Historial SAN</span>
          <span className="panel-toggle-mark">{historyOpen ? '▾' : '▸'}</span>
        </button>
        {historyOpen ? (
          <motion.div className="move-list" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {rows.length === 0 ? <p className="panel-hint">El cronista espera la primera escaramuza.</p> : null}
            {rows.map((row) => (
              <div className="move-row" key={`${row.fullmove}-${row.white?.san ?? row.black?.san ?? ''}`}>
                <span className="move-number">{row.fullmove}.</span>
                <span className={`move-san ${row.white?.isCapture ? 'is-capture' : ''}`}>{row.white?.san ?? '…'}</span>
                <span className={`move-san ${row.black?.isCapture ? 'is-capture' : ''}`}>{row.black?.san ?? '…'}</span>
              </div>
            ))}
          </motion.div>
        ) : null}
      </section>

      <section className="panel-block">
        {advice ? (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="panel-hint is-advice">
            {advice}
          </motion.p>
        ) : null}
        <div className="panel-actions">
          <button type="button" className="ghost-button" onClick={() => undoMove()}>
            Revertir
          </button>
          <button
            type="button"
            className="ghost-button"
            disabled={isThinking || isResolving}
            onClick={() => {
              const result = hint();
              setAdvice(result ? `El consejo sugiere ${result.san} (${(result.score / 100).toFixed(2)})` : null);
            }}
          >
            Consejo
          </button>
          <button
            type="button"
            className="ghost-button is-primary"
            onClick={() => {
              playInterfaceSound();
              onCollapse();
            }}
          >
            Más tablero
          </button>
        </div>
        <p className="panel-hint panel-footnote">
          {PIECE_NAMES_ES.p} a {PIECE_NAMES_ES.k}: las seis clases desfilan sobre pedestales de su facción.
        </p>
      </section>
    </aside>
  );
}
