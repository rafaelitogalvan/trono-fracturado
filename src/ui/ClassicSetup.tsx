import { useState } from 'react';
import type { JSX } from 'react';
import { motion } from 'framer-motion';
import { playInterfaceSound } from '../audio/useSoundBridge';
import { getAmbience } from '../campaign/ambience';
import { FACTIONS } from '../campaign/factions';
import { SCENARIO_LIST, getScenario } from '../campaign/scenarios';
import type { ScenarioId } from '../campaign/scenarios';
import { TIME_CONTROLS, TIME_CONTROL_IDS } from '../campaign/tempo';
import type { TimeControlId } from '../campaign/tempo';
import { BOT_LEVELS, BOT_PROFILES } from '../core/BotAI';
import type { PieceColor } from '../core/types';
import { useGameStore } from '../store/useGameStore';
import { Crest } from './Crest';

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
  const [scenarioId, setScenarioId] = useState<ScenarioId>('patio');
  const [timeControl, setTimeControl] = useState<TimeControlId>('unlimited');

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
    <main className="classic-setup">
      <header className="classic-header">
        <button type="button" className="ghost-button" onClick={onBack}>
          ← Campamento
        </button>
        <div>
          <p className="chapters-eyebrow">Batalla campal</p>
          <h1 className="chapters-title">Elige tu campo de honor</h1>
          <p className="chapters-subtitle">Reglas FIDE completas, sin objetivos ocultos.</p>
        </div>
      </header>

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
                className={`faction-card ${active ? 'is-active' : ''}`}
                onClick={() => {
                  setPlayerColor(color);
                }}
                whileHover={{ y: -4 }}
                transition={{ type: 'spring', stiffness: 220, damping: 22 }}
              >
                <Crest faction={faction.id} size={64} />
                <span className="faction-name">{faction.name}</span>
                <span className="faction-motto">«{faction.motto}»</span>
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
        <h2 className="panel-title">Escenario</h2>
        <div className="scenario-grid">
          {SCENARIO_LIST.map((scenario) => {
            const ambience = getAmbience(scenario.ambience);
            const active = scenario.id === scenarioId;
            return (
              <button
                type="button"
                key={scenario.id}
                className={`scenario-card ${active ? 'is-active' : ''}`}
                data-ambience={ambience.id}
                onClick={() => {
                  setScenarioId(scenario.id);
                }}
              >
                <span className="scenario-name">{scenario.name}</span>
                <span className="scenario-copy">{scenario.blurb}</span>
                <span className="scenario-tone">Luz: {ambience.label}</span>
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
        Desenvainar
      </motion.button>
    </main>
  );
}
