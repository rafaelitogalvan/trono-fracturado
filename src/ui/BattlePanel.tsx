import { useState } from 'react';
import type { JSX } from 'react';
import { motion } from 'framer-motion';
import { playInterfaceSound } from '../audio/useSoundBridge';
import { getChapter } from '../campaign/chapters';
import { BOT_LEVELS, BOT_PROFILES } from '../core/BotAI';
import type { BotLevel } from '../core/BotAI';
import type { CameraMode, MoveRecord } from '../core/types';
import { useGameStore } from '../store/useGameStore';

const CAMERA_LABELS: Record<CameraMode, string> = {
  tactical: 'Táctica 45°',
  topdown: 'Cenital',
  orbital: 'Órbita libre',
};

function groupMoves(history: MoveRecord[]): { fullmove: number; white?: MoveRecord; black?: MoveRecord }[] {
  const rows: { fullmove: number; white?: MoveRecord; black?: MoveRecord }[] = [];
  for (const record of history) {
    const last = rows[rows.length - 1];
    if (record.color === 'w' || !last || last.fullmove !== record.fullmove) {
      rows.push({ fullmove: record.fullmove, white: record.color === 'w' ? record : undefined, black: record.color === 'b' ? record : undefined });
    } else {
      last.black = record;
    }
  }
  return rows;
}

export function BattlePanel(): JSX.Element {
  const history = useGameStore((state) => state.history);
  const difficulty = useGameStore((state) => state.difficulty);
  const cameraMode = useGameStore((state) => state.cameraMode);
  const isThinking = useGameStore((state) => state.isThinking);
  const isResolving = useGameStore((state) => state.isResolving);
  const mode = useGameStore((state) => state.mode);
  const mission = useGameStore((state) => state.mission);
  const setDifficulty = useGameStore((state) => state.setDifficulty);
  const setCameraMode = useGameStore((state) => state.setCameraMode);
  const undoMove = useGameStore((state) => state.undoMove);
  const rematch = useGameStore((state) => state.rematch);
  const skipCinematics = useGameStore((state) => state.skipCinematics);
  const hint = useGameStore((state) => state.hint);
  const showEmblems = useGameStore((state) => state.showEmblems);
  const toggleEmblems = useGameStore((state) => state.toggleEmblems);
  const [advice, setAdvice] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(true);

  const rows = groupMoves(history);
  const profile = BOT_PROFILES[difficulty];
  const chapter = mode === 'campaign' ? getChapter(mission?.chapterId ?? null) : null;

  return (
    <aside className="battle-panel">
      {chapter ? (
        <section className="panel-block">
          <h3 className="panel-title">Objetivo del capítulo</h3>
          <p className="panel-hint">
            <strong>{chapter.objective.label}</strong> · {chapter.objective.description}
          </p>
          <p className="panel-hint">
            Rival: {BOT_PROFILES[chapter.difficulty].label} · ELO {BOT_PROFILES[chapter.difficulty].rating}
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

      <section className="panel-block">
        <h3 className="panel-title">Cámara</h3>
        <div className="segmented">
          {(Object.keys(CAMERA_LABELS) as CameraMode[]).map((camera) => (
            <button
              type="button"
              key={camera}
              className={`segment ${camera === cameraMode ? 'is-active' : ''}`}
              onClick={() => {
                setCameraMode(camera);
              }}
            >
              {CAMERA_LABELS[camera]}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={`ghost-button panel-toggle-button ${showEmblems ? 'is-active' : ''}`}
          onClick={toggleEmblems}
          aria-pressed={showEmblems}
        >
          Emblemas tácticos: {showEmblems ? 'visibles' : 'ocultos'} (E)
        </button>
      </section>

      <section className="panel-block panel-block-grow">
        <button
          type="button"
          className="panel-toggle"
          aria-expanded={historyOpen}
          onClick={() => {
            setHistoryOpen((value) => !value);
          }}
        >
          <span className="panel-title">Crónica de la batalla</span>
          <span className="panel-toggle-mark">{historyOpen ? '▾' : '▸'}</span>
        </button>
        {historyOpen ? (
          <motion.div className="move-list" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {rows.length === 0 ? <p className="panel-hint">Aún no corre sangre sobre el tablero.</p> : null}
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
          <button
            type="button"
            className="ghost-button"
            onClick={() => {
              undoMove();
              setAdvice(null);
            }}
          >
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
          <button type="button" className="ghost-button" disabled={!isResolving} onClick={skipCinematics}>
            Saltar
          </button>
          <button
            type="button"
            className="ghost-button is-primary"
            onClick={() => {
              playInterfaceSound();
              rematch();
              setAdvice(null);
            }}
          >
            Repetir batalla
          </button>
        </div>
      </section>
    </aside>
  );
}
