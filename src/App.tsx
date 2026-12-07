import { Suspense, lazy, useState } from 'react';
import type { JSX } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FACTIONS } from './campaign/factions';
import { useGameStore } from './store/useGameStore';
import { BattlePanel } from './ui/BattlePanel';
import { Board2D } from './ui/Board2D';
import { GameHUD } from './ui/GameHUD';
import { MainMenu } from './ui/MainMenu';
import { PromotionDialog } from './ui/PromotionDialog';
import { useCinematicClock } from './ui/hooks';

type Screen = 'menu' | 'battle';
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

export default function App(): JSX.Element {
  const [screen, setScreen] = useState<Screen>('menu');
  const [view, setView] = useState<ViewMode>('diorama');
  useCinematicClock();

  const cameraMode = useGameStore((state) => state.cameraMode);
  const status = useGameStore((state) => state.status);
  const playerColor = useGameStore((state) => state.playerColor);
  const isThinking = useGameStore((state) => state.isThinking);
  const isResolving = useGameStore((state) => state.isResolving);
  const newGame = useGameStore((state) => state.newGame);

  const playerFaction = FACTIONS[playerColor === 'w' ? 'dawn' : 'ash'];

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
              onStart={() => {
                setScreen('battle');
              }}
            />
          </motion.div>
        ) : (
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
                    <p className="modal-copy">
                      {status.endReason === 'checkmate'
                        ? 'El rey ha caído y el estandarte enemigo ondea sobre los escombros.'
                        : status.endReason === 'stalemate'
                          ? 'Ningún bando puede moverse: el campo queda en silencio.'
                          : 'La partida se cierra sin vencedor bajo las leyes del reino.'}
                    </p>
                    <div className="panel-actions">
                      <button
                        type="button"
                        className="ghost-button is-primary"
                        onClick={() => {
                          newGame();
                        }}
                      >
                        Otra batalla
                      </button>
                      <button
                        type="button"
                        className="ghost-button"
                        onClick={() => {
                          setScreen('menu');
                        }}
                      >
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
            <button
              type="button"
              className="back-to-menu"
              onClick={() => {
                setScreen('menu');
              }}
            >
              ← Campamento
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
