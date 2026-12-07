import type { JSX } from 'react';
import { motion } from 'framer-motion';
import { CHAPTERS } from '../campaign/chapters';
import { FACTIONS } from '../campaign/factions';
import { BOT_PROFILES } from '../core/BotAI';
import { useCampaignStore } from '../store/useCampaignStore';
import { useGameStore } from '../store/useGameStore';
import { playInterfaceSound } from '../audio/useSoundBridge';
import { Crest } from './Crest';

interface MainMenuProps {
  onClassic: () => void;
  onCampaign: () => void;
  onContinue?: () => void;
  onSettings?: () => void;
  onExit?: () => void;
  saveLabel?: string;
}

export function MainMenu({ onClassic, onCampaign, onContinue, onSettings, onExit, saveLabel }: MainMenuProps): JSX.Element {
  const difficulty = useGameStore((state) => state.difficulty);
  const playerColor = useGameStore((state) => state.playerColor);
  const progress = useCampaignStore((state) => state.progress);
  const profile = BOT_PROFILES[difficulty];
  const faction = FACTIONS[playerColor === 'w' ? 'dawn' : 'ash'];
  const completed = progress.completed.length;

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

      <div className="menu-modes">
        <motion.button
          type="button"
          className="mode-card"
          whileHover={{ y: -5 }}
          transition={{ type: 'spring', stiffness: 220, damping: 22 }}
          onClick={() => {
            playInterfaceSound();
            onCampaign();
          }}
        >
          <span className="mode-eyebrow">Modo historia</span>
          <span className="mode-title">Cinco capítulos de ceniza</span>
          <span className="mode-copy">
            Prólogos, epílogos, desafíos desde posiciones históricas y reliquias que cambian tus runas.
          </span>
          <span className="mode-meta">
            {completed} / {CHAPTERS.length} capítulos escritos
          </span>
        </motion.button>

        <motion.button
          type="button"
          className="mode-card"
          whileHover={{ y: -5 }}
          transition={{ type: 'spring', stiffness: 220, damping: 22 }}
          onClick={() => {
            playInterfaceSound();
            onClassic();
          }}
        >
          <span className="mode-eyebrow">Batalla campal</span>
          <span className="mode-title">Ajedrez puro, campo de honor</span>
          <span className="mode-copy">
            Elige bando, comandante rival, escenario y reloj. Reglas FIDE completas de la primera a la última jugada.
          </span>
          <span className="mode-meta">
            Rival actual: {profile.label} · ELO {profile.rating}
          </span>
        </motion.button>
      </div>

      <section className="menu-sides menu-sides-compact">
        {(['w', 'b'] as const).map((color) => {
          const item = FACTIONS[color === 'w' ? 'dawn' : 'ash'];
          const active = playerColor === color;
          return (
            <div key={color} className={`faction-badge ${active ? 'is-active' : ''}`}>
              <Crest faction={item.id} size={44} />
              <div>
                <p className="faction-name">{item.name}</p>
                <p className="faction-motto">«{item.motto}»</p>
              </div>
            </div>
          );
        })}
      </section>

      <div className="menu-actions">
        <motion.button
          type="button"
          className="start-button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          disabled={!onContinue}
          onClick={() => {
            playInterfaceSound();
            onContinue?.();
          }}
        >
          Continuar
        </motion.button>
        <motion.button
          type="button"
          className="start-button start-button-ghost"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => {
            playInterfaceSound();
            onClassic();
          }}
        >
          Desenvainar
        </motion.button>
      </div>

      <div className="menu-utility">
        <button
          type="button"
          className="ghost-button"
          onClick={() => {
            playInterfaceSound();
            onSettings?.();
          }}
        >
          Ajustes
        </button>
        <button
          type="button"
          className="ghost-button"
          onClick={() => {
            playInterfaceSound();
            onExit?.();
          }}
        >
          Salir
        </button>
        {onContinue ? <span className="menu-save-label">{saveLabel ?? 'Partida guardada'}</span> : null}
      </div>

      <p className="menu-footer">
        Reglas FIDE completas · motor determinista · IA con poda alfa-beta · audio sintetizado en tiempo real
        <br />
        Comandante del Alba: {faction.commander}
      </p>
    </main>
  );
}
