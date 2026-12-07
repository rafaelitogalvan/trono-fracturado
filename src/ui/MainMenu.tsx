import type { JSX } from 'react';
import { motion } from 'framer-motion';
import { BOT_LEVELS, BOT_PROFILES } from '../core/BotAI';
import type { PieceColor } from '../core/types';
import { FACTIONS } from '../campaign/factions';
import { useGameStore } from '../store/useGameStore';
import { Crest } from './Crest';

interface MainMenuProps {
  onStart: () => void;
}

export function MainMenu({ onStart }: MainMenuProps): JSX.Element {
  const playerColor = useGameStore((state) => state.playerColor);
  const difficulty = useGameStore((state) => state.difficulty);
  const newGame = useGameStore((state) => state.newGame);
  const setDifficulty = useGameStore((state) => state.setDifficulty);

  const chooseSide = (color: PieceColor): void => {
    newGame({ playerColor: color, difficulty });
  };

  return (
    <main className="menu">
      <motion.div
        className="menu-hero"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
      >
        <p className="menu-eyebrow">Ajedrez táctico · fantasía medieval</p>
        <h1 className="menu-title">Crónicas del Trono Fracturado</h1>
        <p className="menu-subtitle">
          El reino se parte en dos. Elige tu estandarte, afila tu acero y disputa cada casilla como si fuera
          el último bastión del mundo conocido.
        </p>
      </motion.div>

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
                chooseSide(color);
              }}
              whileHover={{ y: -4 }}
              transition={{ type: 'spring', stiffness: 220, damping: 22 }}
            >
              <Crest faction={faction.id} size={72} />
              <span className="faction-name">{faction.name}</span>
              <span className="faction-motto">«{faction.motto}»</span>
              <span className="faction-commander">Al mando de {faction.commander}</span>
              <span className="faction-side">{color === 'w' ? 'Juega con las blancas' : 'Juega con las negras'}</span>
            </motion.button>
          );
        })}
      </div>

      <section className="menu-difficulty">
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

      <motion.button
        type="button"
        className="start-button"
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={() => {
          newGame({ playerColor, difficulty });
          onStart();
        }}
      >
        Desenvainar
      </motion.button>

      <p className="menu-footer">
        Reglas FIDE completas · motor determinista · IA con poda alfa-beta
      </p>
    </main>
  );
}
