import type { JSX } from 'react';
import { motion } from 'framer-motion';
import { getChapter } from '../campaign/chapters';
import { FACTIONS } from '../campaign/factions';
import { huntTargetLabel } from '../campaign/objectives';
import { formatClock } from '../campaign/tempo';
import { BOT_PROFILES } from '../core/BotAI';
import { useGameStore } from '../store/useGameStore';
import { CHARACTERS } from '../campaign/characters';
import { useCommander } from '../store/useAvatarStore';
import { PortraitAvatar } from './PortraitAvatar';
import { lastMoveLabel, resolveTurnIndicator } from './hudStatus';
import { VolumeControl } from './VolumeControl';

interface GameHUDProps {
  onPause: () => void;
  onTogglePanel: () => void;
  panelOpen: boolean;
}

export function GameHUD({ onPause, onTogglePanel, panelOpen }: GameHUDProps): JSX.Element {
  const turn = useGameStore((state) => state.turn);
  const status = useGameStore((state) => state.status);
  const isThinking = useGameStore((state) => state.isThinking);
  const isResolving = useGameStore((state) => state.isResolving);
  const activeEvent = useGameStore((state) => state.activeEvent);
  const difficulty = useGameStore((state) => state.difficulty);
  const playerColor = useGameStore((state) => state.playerColor);
  const banner = useGameStore((state) => state.banner);
  const mode = useGameStore((state) => state.mode);
  const mission = useGameStore((state) => state.mission);
  const missionOutcome = useGameStore((state) => state.missionOutcome);
  const clock = useGameStore((state) => state.clock);
  const lastMove = useGameStore((state) => state.lastMove);

  const playerFaction = FACTIONS[playerColor === 'w' ? 'dawn' : 'ash'];
  const rivalFaction = FACTIONS[playerColor === 'w' ? 'ash' : 'dawn'];
  const avatar = useCommander();
  const playerCommander = mode === 'campaign' ? avatar : CHARACTERS[playerColor === 'w' ? 'alistair' : 'malakor'];
  const rivalCommander = CHARACTERS[playerColor === 'w' ? 'vespera' : 'alistair'];
  const indicator = resolveTurnIndicator({ turn, status, isResolving, activeEvent, isThinking });
  const profile = BOT_PROFILES[difficulty];
  const chapter = mode === 'campaign' ? getChapter(mission?.chapterId ?? null) : null;
  const campaignRival = chapter ? CHARACTERS[chapter.rival] : null;
  const playerMs = playerColor === 'w' ? clock.whiteMs : clock.blackMs;
  const rivalMs = playerColor === 'w' ? clock.blackMs : clock.whiteMs;
  const showClock = clock.control !== 'unlimited';
  const actorIsPlayer = indicator.turn === playerColor;

  return (
    <header className="hud">
      <div className={`hud-side ${actorIsPlayer ? 'is-active' : ''}`}>
        <PortraitAvatar key={playerCommander.id} character={playerCommander} size={40} speaking={actorIsPlayer} />
        <div className="hud-side-text">
          <p className="hud-name">{mode === 'campaign' ? playerCommander.name : playerFaction.name}</p>
          <p className="hud-role">
            Tú · {playerColor === 'w' ? 'Blancas' : 'Negras'}
            {showClock ? ` · ${formatClock(playerMs)}` : ''}
          </p>
        </div>
      </div>

      <div className="hud-center">
        <p
          className={`hud-status ${status.inCheck && !indicator.isCombat ? 'is-alert' : ''} ${indicator.isCombat ? 'is-combat' : ''}`}
          data-combat={indicator.isCombat ? 'true' : 'false'}
        >
          {indicator.isCombat ? <span className="combat-dot" aria-hidden="true" /> : null}
          {indicator.label}
        </p>
        <p className="hud-plies">
          {lastMoveLabel(lastMove)}
          {mission ? (
            <span className="hud-objective-inline">
              · {mission.kind === 'hunt' ? 'Caza' : 'Mate'}:{' '}
              {missionOutcome && missionOutcome.state === 'active' && mission.kind === 'hunt'
                ? huntTargetLabel(mission.targetPiece)
                : mission.label}
            </span>
          ) : null}
        </p>
        {banner ? (
          <motion.p key={banner} className="hud-banner" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {banner}
          </motion.p>
        ) : null}
      </div>

      <div className={`hud-side hud-side-right ${!actorIsPlayer && !status.isGameOver ? 'is-active' : ''}`}>
        <div className="hud-side-text hud-side-text-right">
          <p className="hud-name">{chapter ? chapter.title : rivalFaction.name}</p>
          <p className="hud-role">
            {profile.label}
            {showClock ? ` · ${formatClock(rivalMs)}` : ` · ELO ${profile.rating}`}
          </p>
        </div>
        <PortraitAvatar character={campaignRival ?? rivalCommander} size={40} speaking={!actorIsPlayer} />
        <div className="hud-actions">
          <VolumeControl />
          <button
            type="button"
            className={`icon-button ${panelOpen ? 'is-active' : ''}`}
            aria-label={panelOpen ? 'Ocultar crónica' : 'Mostrar crónica'}
            aria-pressed={panelOpen}
            title="Crónica de la batalla"
            onClick={onTogglePanel}
          >
            ☰
          </button>
          <button type="button" className="icon-button" aria-label="Pausa" title="Pausa (Esc)" onClick={onPause}>
            ⏸
          </button>
        </div>
      </div>
    </header>
  );
}
