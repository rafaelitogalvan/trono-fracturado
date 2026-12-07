import type { JSX } from 'react';
import { motion } from 'framer-motion';
import { getChapter } from '../campaign/chapters';
import { FACTIONS } from '../campaign/factions';
import { huntTargetLabel } from '../campaign/objectives';
import { formatClock } from '../campaign/tempo';
import { BOT_PROFILES } from '../core/BotAI';
import type { PieceColor } from '../core/types';
import { useGameStore } from '../store/useGameStore';
import { Crest } from './Crest';
import { VolumeControl } from './VolumeControl';

function moralityPercent(balance: number): number {
  const clamped = Math.max(-1000, Math.min(1000, balance));
  return Math.round(50 + (clamped / 1000) * 50);
}

function statusLabel(
  turn: PieceColor,
  inCheck: boolean,
  isCheckmate: boolean,
  isStalemate: boolean,
  isDraw: boolean,
  isThinking: boolean,
): string {
  if (isCheckmate) return 'Jaque mate';
  if (isStalemate) return 'Ahogado · tablas';
  if (isDraw) return 'Tablas';
  if (inCheck) return '¡Jaque al rey!';
  if (isThinking) return 'El rival medita su jugada…';
  return turn === 'w' ? 'Turno de la Orden del Alba' : 'Turno de la Legión de Ceniza';
}

export function GameHUD(): JSX.Element {
  const turn = useGameStore((state) => state.turn);
  const status = useGameStore((state) => state.status);
  const isThinking = useGameStore((state) => state.isThinking);
  const difficulty = useGameStore((state) => state.difficulty);
  const playerColor = useGameStore((state) => state.playerColor);
  const banner = useGameStore((state) => state.banner);
  const mode = useGameStore((state) => state.mode);
  const mission = useGameStore((state) => state.mission);
  const missionOutcome = useGameStore((state) => state.missionOutcome);
  const clock = useGameStore((state) => state.clock);

  const playerFaction = FACTIONS[playerColor === 'w' ? 'dawn' : 'ash'];
  const rivalFaction = FACTIONS[playerColor === 'w' ? 'ash' : 'dawn'];
  const morality = moralityPercent(status.materialBalance);
  const label = statusLabel(turn, status.inCheck, status.isCheckmate, status.isStalemate, status.isDraw, isThinking);
  const profile = BOT_PROFILES[difficulty];
  const chapter = mode === 'campaign' ? getChapter(mission?.chapterId ?? null) : null;
  const playerMs = playerColor === 'w' ? clock.whiteMs : clock.blackMs;
  const rivalMs = playerColor === 'w' ? clock.blackMs : clock.whiteMs;
  const showClock = clock.control !== 'unlimited';

  return (
    <header className="hud">
      <div className="hud-commander">
        <Crest faction={playerFaction.id} size={46} />
        <div>
          <p className="hud-name">{playerFaction.name}</p>
          <p className="hud-role">Tú · {playerColor === 'w' ? 'Blancas' : 'Negras'}</p>
          {chapter ? <p className="hud-chapter">{chapter.subtitle}</p> : null}
        </div>
      </div>

      <div className="hud-center">
        <div className="morality">
          <span className="morality-label">Moral del ejército</span>
          <div className="morality-track">
            <motion.div
              className="morality-fill"
              animate={{ width: `${morality}%` }}
              transition={{ type: 'spring', stiffness: 90, damping: 18 }}
            />
            <span className="morality-tick" />
          </div>
          <span className="morality-value">
            {status.materialBalance > 0 ? '+' : ''}
            {(status.materialBalance / 100).toFixed(1)}
          </span>
        </div>
        <p className={`hud-status ${status.inCheck ? 'is-alert' : ''}`}>{label}</p>
        <p key={banner ?? 'idle'} className="hud-banner">
          {banner ?? ' '}
        </p>
        {mission ? (
          <p className={`hud-objective objective-${mission.kind}`}>
            <span className="objective-tag">{mission.kind === 'hunt' ? 'Caza' : 'Mate'}</span>
            <span className="hud-objective-label">{mission.label}</span>
            <span className="hud-objective-detail">
              {missionOutcome && missionOutcome.state === 'active' && mission.kind === 'hunt'
                ? `Objetivo: ${huntTargetLabel(mission.targetPiece)}`
                : missionOutcome
                  ? missionOutcome.detail
                  : 'Objetivo activo'}
            </span>
          </p>
        ) : null}
      </div>

      <div className="hud-commander hud-commander-right">
        {showClock ? (
          <div className="clock-strip" aria-label="Reloj de la batalla">
            <span className={`clock-cell ${turn === playerColor ? 'is-running' : ''} ${playerMs < 30_000 ? 'is-low' : ''}`}>
              {formatClock(playerMs)}
            </span>
            <span className={`clock-cell clock-cell-rival ${turn !== playerColor ? 'is-running' : ''} ${rivalMs < 30_000 ? 'is-low' : ''}`}>
              {formatClock(rivalMs)}
            </span>
          </div>
        ) : null}
        <div>
          <p className="hud-name">{chapter ? chapter.title : rivalFaction.name}</p>
          <p className="hud-role">
            {profile.label} · ELO {profile.rating}
          </p>
        </div>
        <Crest faction={rivalFaction.id} size={46} />
        <VolumeControl />
      </div>
    </header>
  );
}
