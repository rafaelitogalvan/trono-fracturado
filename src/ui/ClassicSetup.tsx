import { lazy, Suspense, useState } from 'react';
import type { JSX } from 'react';
import { motion } from 'framer-motion';
import { playInterfaceSound } from '../audio/useSoundBridge';
import { FACTIONS } from '../campaign/factions';
import { SCENARIO_LIST, getScenario } from '../campaign/scenarios';
import type { ScenarioId } from '../campaign/scenarios';
import { TIME_CONTROLS, TIME_CONTROL_IDS } from '../campaign/tempo';
import type { TimeControlId } from '../campaign/tempo';
import { BOT_LEVELS, BOT_PROFILES } from '../core/BotAI';
import type { PieceColor } from '../core/types';
import { useGameStore } from '../store/useGameStore';
import { Crest } from './Crest';
import { GameIcon } from './GameIcon';

const ScenarioPreview = lazy(() => import('./ScenarioPreview'));

interface ClassicSetupProps {
  onStart: () => void;
  onBack: () => void;
}

export function ClassicSetup({ onStart, onBack }: ClassicSetupProps): JSX.Element {
  const playerColor = useGameStore((state) => state.playerColor);
  const difficulty = useGameStore((state) => state.difficulty);
  const newGame = useGameStore((state) => state.newGame);
  const setDifficulty = useGameStore((state) => state.setDifficulty);
  const setPlayerColor = useGameStore((state) => state.setPlayerColor);
  const [scenarioId, setScenarioId] = useState<ScenarioId>('pradera');
  const [timeControl, setTimeControl] = useState<TimeControlId>('unlimited');

  const scenarioIndex = SCENARIO_LIST.findIndex((entry) => entry.id === scenarioId);
  const selectedScenario = getScenario(scenarioId);
  const slide = (step: number): void => {
    playInterfaceSound();
    const next = (scenarioIndex + step + SCENARIO_LIST.length) % SCENARIO_LIST.length;
    setScenarioId(SCENARIO_LIST[next].id);
  };

  const launcher = (): void => {
    const scenario = getScenario(scenarioId);
    playInterfaceSound();
    newGame({
      playerColor,
      difficulty,
      fen: scenario.fen,
      ambience: scenario.ambience,
      mission: null,
      timeControl,
      mode: 'classic',
    });
    onStart();
  };

  return (
    <main className="classic-setup match-setup">
      <header className="classic-header">
        <button type="button" className="ghost-button" onClick={onBack}>
          ← Campamento
        </button>
        <div>
          <h1 className="chapters-title">Batalla campal</h1>
        </div>
      </header>

      <section className="scenario-carousel" aria-label="Selector de arena"
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            slide(event.key === 'ArrowLeft' ? -1 : 1);
          }
        }}>
        <div className="scenario-preview">
          <Suspense fallback={<p className="scene-preview-placeholder">Cargando vista previa…</p>}>
            <ScenarioPreview ambience={selectedScenario.ambience} />
          </Suspense>
          <button type="button" className="field-icon scene-arrow is-prev" aria-label="Arena anterior" onClick={() => slide(-1)}><GameIcon name="left" /></button>
          <button type="button" className="field-icon scene-arrow is-next" aria-label="Arena siguiente" onClick={() => slide(1)}><GameIcon name="right" /></button>
        </div>
        <div className="scenario-caption" aria-live="polite">
          <div><h2>{selectedScenario.name}</h2><p>{selectedScenario.blurb}</p></div>
          <span className="scenario-position">{scenarioIndex + 1} / {SCENARIO_LIST.length}</span>
        </div>
      </section>

      <section className="classic-block">
        <h2 className="panel-title">Estandarte</h2>
        <div className="menu-sides">
          {(['w', 'b'] as PieceColor[]).map((color) => {
            const faction = FACTIONS[color === 'w' ? 'dawn' : 'ash'];
            const active = playerColor === color;
            return (
              <motion.button
                type="button"
                key={color}
                aria-pressed={active}
                className={`faction-card ${active ? 'is-active' : ''}`}
                onClick={() => {
                  setPlayerColor(color);
                }}
                whileHover={{ y: -4 }}
                transition={{ type: 'spring', stiffness: 220, damping: 22 }}
              >
                <Crest faction={faction.id} size={64} />
                <span className="faction-name">{faction.name}</span>
                <span className="faction-side">{color === 'w' ? 'Blancas' : 'Negras'}</span>
              </motion.button>
            );
          })}
        </div>
      </section>

      <section className="classic-block">
        <h2 className="panel-title">Comandante enemigo</h2>
        <div className="difficulty-grid difficulty-grid-wide">
          {BOT_LEVELS.map((level) => {
            const profile = BOT_PROFILES[level];
            return (
              <button
                type="button"
                key={level}
                aria-pressed={level === difficulty}
                className={`difficulty-card ${level === difficulty ? 'is-active' : ''}`}
                onClick={() => {
                  setDifficulty(level);
                }}
              >
                <span className="difficulty-label">{profile.label}</span>
                <span className="difficulty-rating">ELO {profile.rating}</span>
                <span className="difficulty-copy">{profile.description}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="classic-block">
        <h2 className="panel-title">Reloj</h2>
        <div className="segmented segmented-wide">
          {TIME_CONTROL_IDS.map((id) => (
            <button
              type="button"
              key={id}
              aria-pressed={id === timeControl}
              className={`segment ${id === timeControl ? 'is-active' : ''}`}
              onClick={() => {
                setTimeControl(id);
              }}
            >
              {TIME_CONTROLS[id].label}
            </button>
          ))}
        </div>
        <p className="panel-hint">{TIME_CONTROLS[timeControl].description}</p>
      </section>

      <motion.button
        type="button"
        className="start-button"
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={launcher}
      >
        Iniciar partida
      </motion.button>
    </main>
  );
}
