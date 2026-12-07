import { useState } from 'react';
import type { JSX } from 'react';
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
import { OrnamentDivider, OrnamentFrame } from './OrnamentFrame';
import ScenarioPreview from './ScenarioPreview';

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
    <main className="skirmish-screen">
      <section className="skirmish-stage" aria-label="Batalla campal">
        <header className="chapters-bar">
          <button type="button" className="bar-button" onClick={onBack}>
            ← Campamento
          </button>
          <p className="bar-banner">
            Batalla campal <em>Partida libre</em>
          </p>
          <span className="bar-coins" aria-hidden="true">
            {scenarioIndex + 1}/{SCENARIO_LIST.length}
          </span>
        </header>

        <div
          className="scenario-stage"
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
              event.preventDefault();
              slide(event.key === 'ArrowLeft' ? -1 : 1);
            }
          }}
        >
          <ScenarioPreview ambience={selectedScenario.ambience} />
          <button type="button" className="field-icon scene-arrow is-prev" aria-label="Arena anterior" onClick={() => slide(-1)}>
            <GameIcon name="left" />
          </button>
          <button type="button" className="field-icon scene-arrow is-next" aria-label="Arena siguiente" onClick={() => slide(1)}>
            <GameIcon name="right" />
          </button>
          <div className="scenario-caption" aria-live="polite">
            <div>
              <h2>{selectedScenario.name}</h2>
              <p>{selectedScenario.blurb}</p>
            </div>
            <span className="scenario-position">{scenarioIndex + 1} / {SCENARIO_LIST.length}</span>
          </div>
        </div>
      </section>

      <aside className="skirmish-panel" aria-label="Configuración de la partida">
        <OrnamentFrame tone="iron" label="Configuración" className="skirmish-frame">
          <div className="skirmish-scroll">
            <h2 className="skirmish-heading">Estandarte</h2>
            <div className="skirmish-factions">
              {(['w', 'b'] as PieceColor[]).map((color) => {
                const faction = FACTIONS[color === 'w' ? 'dawn' : 'ash'];
                const active = playerColor === color;
                return (
                  <button
                    type="button"
                    key={color}
                    aria-pressed={active}
                    className={`skirmish-faction is-${color === 'w' ? 'dawn' : 'ash'} ${active ? 'is-active' : ''}`}
                    onClick={() => setPlayerColor(color)}
                  >
                    <Crest faction={faction.id} size={34} />
                    <span className="skirmish-faction-name">{faction.name}</span>
                    <span className="skirmish-faction-side">{color === 'w' ? 'Blancas' : 'Negras'}</span>
                  </button>
                );
              })}
            </div>

            <OrnamentDivider />

            <h2 className="skirmish-heading">Comandante enemigo</h2>
            <div className="skirmish-levels">
              {BOT_LEVELS.map((level) => {
                const profile = BOT_PROFILES[level];
                return (
                  <button
                    type="button"
                    key={level}
                    aria-pressed={level === difficulty}
                    className={`skirmish-level ${level === difficulty ? 'is-active' : ''}`}
                    onClick={() => setDifficulty(level)}
                  >
                    <span className="skirmish-level-name">{profile.label}</span>
                    <span className="skirmish-level-elo">{profile.rating}</span>
                  </button>
                );
              })}
            </div>

            <OrnamentDivider />

            <h2 className="skirmish-heading">Reloj</h2>
            <div className="skirmish-clock">
              {TIME_CONTROL_IDS.map((id) => (
                <button
                  type="button"
                  key={id}
                  aria-pressed={id === timeControl}
                  className={`segment ${id === timeControl ? 'is-active' : ''}`}
                  onClick={() => setTimeControl(id)}
                >
                  {TIME_CONTROLS[id].label}
                </button>
              ))}
            </div>
            <p className="panel-hint">{TIME_CONTROLS[timeControl].description}</p>
          </div>

          <button type="button" className="gold-button skirmish-start" onClick={launcher}>
            Iniciar partida
          </button>
        </OrnamentFrame>
      </aside>
    </main>
  );
}
