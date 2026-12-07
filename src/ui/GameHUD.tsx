import type { JSX } from 'react';
import { getChapter } from '../campaign/chapters';
import { FACTIONS } from '../campaign/factions';
import { formatClock } from '../campaign/tempo';
import { useGameStore } from '../store/useGameStore';
import { CHARACTERS } from '../campaign/characters';
import { useCommander } from '../store/useAvatarStore';
import { PortraitAvatar } from './PortraitAvatar';
import { resolveTurnIndicator } from './hudStatus';

import { BattleControls } from './BattleControls';
import { HintBanner, HintWalletBadge } from './HintBanner';

interface GameHUDProps {
  onSettings: () => void;
}

export function GameHUD({ onSettings }: GameHUDProps): JSX.Element {
  const turn = useGameStore((state) => state.turn);
  const status = useGameStore((state) => state.status);
  const isThinking = useGameStore((state) => state.isThinking);
  const isResolving = useGameStore((state) => state.isResolving);
  const activeEvent = useGameStore((state) => state.activeEvent);
  const playerColor = useGameStore((state) => state.playerColor);
  const mode = useGameStore((state) => state.mode);
  const mission = useGameStore((state) => state.mission);
  const clock = useGameStore((state) => state.clock);

  const playerFaction = FACTIONS[playerColor === 'w' ? 'dawn' : 'ash'];
  const rivalFaction = FACTIONS[playerColor === 'w' ? 'ash' : 'dawn'];
  const avatar = useCommander();
  const playerCommander = mode === 'campaign' ? avatar : CHARACTERS[playerColor === 'w' ? 'alistair' : 'malakor'];
  const rivalCommander = CHARACTERS[playerColor === 'w' ? 'vespera' : 'alistair'];
  const indicator = resolveTurnIndicator({ turn, status, isResolving, activeEvent, isThinking });
  const chapter = mode === 'campaign' ? getChapter(mission?.chapterId ?? null) : null;
  const campaignRival = chapter ? CHARACTERS[chapter.rival] : null;
  const playerMs = playerColor === 'w' ? clock.whiteMs : clock.blackMs;
  const rivalMs = playerColor === 'w' ? clock.blackMs : clock.whiteMs;
  const showClock = clock.control !== 'unlimited';
  const actorIsPlayer = indicator.turn === playerColor;

  return (
    <>
    <header className="hud field-hud">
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
      </div>

      <div className={`hud-side hud-side-right ${!actorIsPlayer && !status.isGameOver ? 'is-active' : ''}`}>
        <div className="hud-side-text hud-side-text-right">
          <p className="hud-name">{rivalFaction.name}</p>
          {showClock ? <p className="hud-role">{formatClock(rivalMs)}</p> : null}
        </div>
        <PortraitAvatar character={campaignRival ?? rivalCommander} size={40} speaking={!actorIsPlayer} />
        <HintWalletBadge />
        <BattleControls onSettings={onSettings} />
      </div>
    </header>
    <HintBanner />
    </>
  );
}
