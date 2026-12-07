import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import './ui/screens.css';
import type { JSX } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { playInterfaceSound, useSoundBridge, useSoundtrack } from './audio/useSoundBridge';
import type { ScoreMode } from './audio/SoundEngine';
import { getChapter } from './campaign/chapters';
import { FACTIONS } from './campaign/factions';
import { evaluateMission, missionFromChapter } from './campaign/objectives';
import { describeSavedGame, loadGame } from './game/autosave';
import { autosaveNow, useAutosave } from './game/useAutosave';
import { useCampaignStore } from './store/useCampaignStore';
import { useGameStore } from './store/useGameStore';
import { useSettingsStore, applyUiScale, syncAudio } from './store/useSettingsStore';
import { BattleDock } from './ui/BattleDock';
import { BattlePanel } from './ui/BattlePanel';
import { Board2D } from './ui/Board2D';
import { CampaignMap } from './ui/CampaignMap';
import { StoryCutscene } from './ui/StoryCutscene';
import { ClassicSetup } from './ui/ClassicSetup';
import { GameHUD } from './ui/GameHUD';
import { LastMovePill } from './ui/LastMovePill';
import { MainMenu } from './ui/MainMenu';
import { PauseMenu } from './ui/PauseMenu';
import { PromotionDialog } from './ui/PromotionDialog';
import { ResultsModal } from './ui/ResultsModal';
import { ReviewPanel } from './ui/ReviewPanel';
import { SettingsPanel } from './ui/SettingsPanel';
import { ThemeSetter } from './ui/ThemeSetter';
import { useCinematicClock, useClockTicker } from './ui/hooks';
import { useMediaQuery } from './ui/useMediaQuery';

type Screen = 'menu' | 'chapters' | 'classic' | 'prologue' | 'epilogue' | 'battle';
type ViewMode = 'diorama' | 'board2d';

const ArenaScene = lazy(async () => {
  const module = await import('./engine3d/ArenaScene');
  return { default: module.ArenaScene };
});

export default function App(): JSX.Element {
  const [screen, setScreen] = useState<Screen>('menu');
  const view: ViewMode = useGameStore((state) => state.boardView);
  const [paused, setPaused] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const narrow = useMediaQuery('(max-width: 1023px)');
  const [panelOverride, setPanelOverride] = useState<boolean | null>(null);
  const panelOpen = panelOverride ?? !narrow;
  const [saveLabel, setSaveLabel] = useState(() => describeSavedGame(loadGame()));

  useCinematicClock();
  useClockTicker();
  useSoundBridge();
  useAutosave();

  const cameraMode = useGameStore((state) => state.cameraMode);
  const status = useGameStore((state) => state.status);
  const playerColor = useGameStore((state) => state.playerColor);
  const isThinking = useGameStore((state) => state.isThinking);
  const isResolving = useGameStore((state) => state.isResolving);
  const mode = useGameStore((state) => state.mode);
  let score: ScoreMode | null = null;
  if (screen === 'menu' || screen === 'chapters' || screen === 'classic') {
    score = screen === 'classic' ? 'menu' : screen;
  } else if (screen === 'battle' && !paused && !reviewing && !status.isGameOver) {
    score = mode === 'campaign' ? 'battle' : 'classic';
  }
  useSoundtrack(score);

  useEffect(() => {
    applyUiScale(useSettingsStore.getState().uiScale);
    syncAudio(useSettingsStore.getState());
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const key = event.key.toLowerCase();
      if (screen === 'battle' && key === 'e') {
        useGameStore.getState().toggleEmblems();
      }
      if (screen === 'battle' && event.key === 'Escape') {
        event.preventDefault();
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        if (reviewing) {
          setReviewing(false);
          return;
        }
        setPaused((value) => !value);
      }
      if (event.key === 'F11') {
        event.preventDefault();
        void toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [screen, settingsOpen, reviewing]);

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
    autosaveNow();
    setSaveLabel(describeSavedGame(loadGame()));
    setPaused(false);
    setReviewing(false);
    setScreen('prologue');
  };

  const leaveToChapters = (): void => {
    useCampaignStore.getState().leaveCampaign();
    setScreen('chapters');
  };

  const leaveBattle = useCallback((): void => {
    setPaused(false);
    setReviewing(false);
    autosaveNow();
    setSaveLabel(describeSavedGame(loadGame()));
    if (useGameStore.getState().mode === 'campaign') {
      leaveToChapters();
      return;
    }
    setScreen('menu');
  }, []);

  const continueBattle = useCallback((): void => {
    const save = loadGame();
    if (!save) return;
    setPaused(false);
    setReviewing(false);
    useGameStore.getState().restoreGame(save);
    setScreen('battle');
  }, []);

  const renderCinematic = (kind: 'prologue' | 'epilogue'): JSX.Element | null => {
    if (!chapter) return null;
    return (
      <StoryCutscene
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
      <ThemeSetter />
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
              onContinue={saveLabel === 'Sin batalla guardada' ? undefined : continueBattle}
              saveLabel={saveLabel}
              onSettings={() => {
                setSettingsOpen(true);
              }}
              onExit={() => {
                window.close();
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
            <CampaignMap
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
                autosaveNow();
                setSaveLabel(describeSavedGame(loadGame()));
                setPaused(false);
                setReviewing(false);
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
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <GameHUD
              onPause={() => {
                setPaused(true);
              }}
              onTogglePanel={() => {
                setPanelOverride(!panelOpen);
              }}
              panelOpen={panelOpen}
            />

            <div className={`battle-body ${panelOpen ? 'has-panel' : 'is-wide'}`}>
              <div className={`board-stage mode-${cameraMode} ${view === 'diorama' ? 'is-diorama' : ''}`}>
                {view === 'diorama' ? (
                  <Suspense fallback={<div className="arena-loading">Forjando el diorama…</div>}>
                    <ArenaScene />
                  </Suspense>
                ) : (
                  <Board2D />
                )}
                <LastMovePill />
                {isThinking || isResolving ? (
                  <div className="stage-indicator">
                    <span className="spinner" aria-hidden="true" />
                    {isThinking ? 'El rival calcula…' : 'Captura en curso'}
                  </div>
                ) : null}
              </div>
              {panelOpen ? <BattlePanel onCollapse={() => setPanelOverride(false)} /> : null}
            </div>

            <BattleDock
              view={view}
              onToggleView={() => {
                useGameStore.getState().setBoardView(view === 'diorama' ? 'board2d' : 'diorama');
              }}
              onPause={() => {
                setPaused(true);
              }}
              onLeave={leaveBattle}
            />

            <PromotionDialog />

            <AnimatePresence>
              {paused && !status.isGameOver ? (
                <PauseMenu
                  key="pause"
                  onResume={() => {
                    setPaused(false);
                  }}
                  onSettings={() => {
                    setSettingsOpen(true);
                  }}
                  onLeave={leaveBattle}
                />
              ) : null}
            </AnimatePresence>

            <AnimatePresence>
              {status.isGameOver && !reviewing ? (
                <ResultsModal
                  key="results"
                  status={status}
                  playerColor={playerColor}
                  history={useGameStore.getState().history}
                  onReview={() => {
                    setReviewing(true);
                  }}
                  onRematch={() => {
                    useGameStore.getState().rematch();
                    setReviewing(false);
                  }}
                  onLeave={leaveBattle}
                >
                  {campaign && chapter ? (
                    <p className="modal-copy">
                      {chapter.objective.label} · {report ? report.headline : 'Objetivo pendiente'}
                    </p>
                  ) : null}
                  {campaign && phase === 'epilogue' ? (
                    <button
                      type="button"
                      className="ghost-button is-primary"
                      onClick={() => {
                        playInterfaceSound();
                        setScreen('epilogue');
                      }}
                    >
                      Ver epílogo
                    </button>
                  ) : null}
                </ResultsModal>
              ) : null}
            </AnimatePresence>

            {reviewing ? <ReviewPanel onClose={() => setReviewing(false)} /> : null}
          </motion.div>
        ) : null}
      </AnimatePresence>

      {settingsOpen ? (
        <SettingsPanel
          onClose={() => {
            setSettingsOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}


function toggleFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve();
  if (document.fullscreenElement) {
    return document.exitFullscreen().catch(() => undefined);
  }
  return document.documentElement.requestFullscreen().catch(() => undefined);
}
