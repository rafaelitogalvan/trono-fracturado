import { Suspense, lazy, useEffect, useState } from 'react';
import type { JSX } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { playInterfaceSound, useSoundBridge } from './audio/useSoundBridge';
import { getChapter } from './campaign/chapters';
import { FACTIONS } from './campaign/factions';
import { evaluateMission, missionFromChapter } from './campaign/objectives';
import { useCampaignStore } from './store/useCampaignStore';
import { useGameStore } from './store/useGameStore';
import { BattlePanel } from './ui/BattlePanel';
import { Board2D } from './ui/Board2D';
import { ChapterSelect } from './ui/ChapterSelect';
import { CinematicScreen } from './ui/CinematicScreen';
import { ClassicSetup } from './ui/ClassicSetup';
import { GameHUD } from './ui/GameHUD';
import { MainMenu } from './ui/MainMenu';
import { PromotionDialog } from './ui/PromotionDialog';
import { useCinematicClock, useClockTicker } from './ui/hooks';

type Screen = 'menu' | 'chapters' | 'classic' | 'prologue' | 'epilogue' | 'battle';
type ViewMode = 'diorama' | 'board2d';

const ArenaScene = lazy(async () => {
  const module = await import('./engine3d/ArenaScene');
  return { default: module.ArenaScene };
});

function resultHeadline(result: 'ongoing' | 'white' | 'black' | 'draw', playerColor: string): string {
  if (result === 'draw') return 'Tablas en el campo de batalla';
  const winner = result === 'white' ? 'w' : 'b';
  return winner === playerColor ? 'La victoria es tuya' : 'El trono te ha sido arrebatado';
}

function resultCopy(reason: string): string {
  switch (reason) {
    case 'checkmate':
      return 'El rey ha caído y el estandarte enemigo ondea sobre los escombros.';
    case 'stalemate':
      return 'Ningún bando puede moverse: el campo queda en silencio.';
    case 'timeout':
      return 'El reloj de guerra se ha agotado antes que el acero.';
    case 'mission':
      return 'El objetivo del capítulo se ha cumplido con las reglas de siempre.';
    default:
      return 'La partida se cierra sin vencedor bajo las leyes del reino.';
  }
}

export default function App(): JSX.Element {
  const [screen, setScreen] = useState<Screen>('menu');
  const [view, setView] = useState<ViewMode>('diorama');
  useCinematicClock();
  useClockTicker();
  useSoundBridge();

  const cameraMode = useGameStore((state) => state.cameraMode);
  const status = useGameStore((state) => state.status);
  const playerColor = useGameStore((state) => state.playerColor);
  const isThinking = useGameStore((state) => state.isThinking);
  const isResolving = useGameStore((state) => state.isResolving);
  const mode = useGameStore((state) => state.mode);
  const rematch = useGameStore((state) => state.rematch);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (event.key.toLowerCase() === 'e' && screen === 'battle') {
        useGameStore.getState().toggleEmblems();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [screen]);

  const phase = useCampaignStore((state) => state.phase);
  const chapterId = useCampaignStore((state) => state.chapterId);
  const report = useCampaignStore((state) => state.report);
  const chapter = getChapter(chapterId);

  const playerFaction = FACTIONS[playerColor === 'w' ? 'dawn' : 'ash'];
  const campaign = mode === 'campaign';

  useEffect(() => {
    if (screen !== 'battle') return;
    if (!campaign) return;
    if (!status.isGameOver) return;
    if (phase !== 'battle') return;
    const game = useGameStore.getState();
    const outcome = game.missionOutcome ?? evaluateMission(game.mission, game.lastMove, game.status);
    useCampaignStore.getState().finishBattle(outcome, game.history.length);
  }, [campaign, phase, screen, status.isGameOver, status.result]);

  const startChapter = (id: string): void => {
    const target = getChapter(id);
    if (!target) return;
    if (!useCampaignStore.getState().openChapter(id)) return;
    useGameStore.getState().newGame({
      fen: target.objective.fen,
      playerColor: target.objective.playerColor,
      difficulty: target.difficulty,
      mode: 'campaign',
      ambience: target.ambience,
      mission: missionFromChapter(target),
      timeControl: 'unlimited',
    });
    setScreen('prologue');
  };

  const leaveToChapters = (): void => {
    useCampaignStore.getState().leaveCampaign();
    setScreen('chapters');
  };

  const renderCinematic = (kind: 'prologue' | 'epilogue'): JSX.Element | null => {
    if (!chapter) return null;
    return (
      <CinematicScreen
        chapter={chapter}
        mode={kind}
        report={report}
        onComplete={() => {
          if (kind === 'prologue') {
            useCampaignStore.getState().advancePhase();
            setScreen('battle');
            return;
          }
          leaveToChapters();
        }}
        onAbort={() => {
          leaveToChapters();
        }}
      />
    );
  };

  return (
    <div className={`app app-${playerFaction.id}`}>
      <div className="app-glow" aria-hidden="true" />
      <AnimatePresence mode="wait">
        {screen === 'menu' ? (
          <motion.div
            key="menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            <MainMenu
              onClassic={() => {
                setScreen('classic');
              }}
              onCampaign={() => {
                setScreen('chapters');
              }}
            />
          </motion.div>
        ) : null}

        {screen === 'chapters' ? (
          <motion.div
            key="chapters"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            <ChapterSelect
              onOpen={startChapter}
              onBack={() => {
                setScreen('menu');
              }}
            />
          </motion.div>
        ) : null}

        {screen === 'classic' ? (
          <motion.div
            key="classic"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            <ClassicSetup
              onStart={() => {
                setScreen('battle');
              }}
              onBack={() => {
                setScreen('menu');
              }}
            />
          </motion.div>
        ) : null}

        {screen === 'prologue' ? (
          <motion.div key="prologue" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {renderCinematic('prologue')}
          </motion.div>
        ) : null}

        {screen === 'epilogue' ? (
          <motion.div key="epilogue" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {renderCinematic('epilogue')}
          </motion.div>
        ) : null}

        {screen === 'battle' ? (
          <motion.div
            key="battle"
            className="battle"
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          >
            <GameHUD />
            <div className="battle-body">
              <div className={`board-stage mode-${cameraMode} ${view === 'diorama' ? 'is-diorama' : ''}`}>
                {view === 'diorama' ? (
                  <Suspense fallback={<div className="arena-loading">Forjando el diorama…</div>}>
                    <ArenaScene />
                  </Suspense>
                ) : (
                  <Board2D />
                )}
                {isThinking || isResolving ? (
                  <div className="stage-indicator">
                    <span className="spinner" aria-hidden="true" />
                    {isThinking ? 'El rival calcula…' : 'Combate en curso'}
                  </div>
                ) : null}
              </div>
              <BattlePanel />
            </div>
            <PromotionDialog />
            <AnimatePresence>
              {status.isGameOver ? (
                <motion.div
                  className="modal-backdrop"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <motion.div
                    className="modal-panel"
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 160, damping: 20 }}
                  >
                    <p className="modal-eyebrow">Fin de la batalla</p>
                    <h2 className="modal-title">{resultHeadline(status.result, playerColor)}</h2>
                    <p className="modal-copy">{resultCopy(status.endReason)}</p>
                    {campaign && chapter ? (
                      <p className="modal-copy">
                        {chapter.objective.label} · {report ? report.headline : missionSummary()}
                      </p>
                    ) : null}
                    <div className="panel-actions">
                      {campaign ? (
                        <>
                          <button
                            type="button"
                            className="ghost-button is-primary"
                            onClick={() => {
                              playInterfaceSound();
                              if (phase === 'epilogue') {
                                setScreen('epilogue');
                              }
                            }}
                          >
                            Ver epílogo
                          </button>
                          <button
                            type="button"
                            className="ghost-button"
                            onClick={() => {
                              useCampaignStore.getState().retryChapter();
                              useCampaignStore.getState().advancePhase();
                              rematch();
                            }}
                          >
                            Repetir capítulo
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="ghost-button is-primary"
                          onClick={() => {
                            playInterfaceSound();
                            rematch();
                          }}
                        >
                          Repetir batalla
                        </button>
                      )}
                      <button type="button" className="ghost-button" onClick={leaveToChaptersOrMenu}>
                        Volver al campamento
                      </button>
                    </div>
                  </motion.div>
                </motion.div>
              ) : null}
            </AnimatePresence>
            <button
              type="button"
              className="view-toggle"
              onClick={() => {
                setView(view === 'diorama' ? 'board2d' : 'diorama');
              }}
            >
              {view === 'diorama' ? 'Tablero 2D' : 'Diorama 3D'}
            </button>
            <button type="button" className="back-to-menu" onClick={leaveToChaptersOrMenu}>
              ← Campamento
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );

  function missionSummary(): string {
    const outcome = useGameStore.getState().missionOutcome;
    return outcome ? outcome.detail : 'Objetivo pendiente';
  }

  function leaveToChaptersOrMenu(): void {
    const gameMode = useGameStore.getState().mode;
    if (gameMode === 'campaign') {
      leaveToChapters();
      return;
    }
    setScreen('menu');
  }
}
