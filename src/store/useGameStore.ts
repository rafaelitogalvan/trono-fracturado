import { create } from 'zustand';
import { scaleCinematicSequence } from '../animation/cinematicPlan';
import { buildCinematicSequence } from '../animation/events';
import type { CinematicEvent } from '../animation/events';
import type { AmbienceId } from '../campaign/ambience';
import { evaluateMission } from '../campaign/objectives';
import type { MissionOutcome, MissionSpec } from '../campaign/objectives';
import { createClock, expiredSide, tickClock as advanceClock } from '../campaign/tempo';
import type { ClockState, TimeControlId } from '../campaign/tempo';
import { useEconomyStore } from './useEconomyStore';
import { BOT_PROFILES, BotAI } from '../core/BotAI';
import type { BotLevel, BotSearchResult } from '../core/BotAI';
import { ChessEngine, STANDARD_FEN } from '../core/ChessEngine';
import { analyzeBestHintAsync } from '../core/hintAdvisor';
import type { TacticalHint } from '../core/hintAdvisor';
import type {
  BoardPiece,
  BoardSquare,
  CameraMode,
  EndReason,
  GameMode,
  GameStatus,
  LegalTarget,
  MoveRecord,
  PieceColor,
  PromotionSymbol,
} from '../core/types';
import { ChessRuleError } from '../core/types';
import { replaySans } from '../game/autosave';
import type { SavedGame } from '../game/autosave';
import { currentCinematic } from './useSettingsStore';

export interface PendingPromotion {
  from: BoardSquare;
  to: BoardSquare;
}

export type MoveOutcome =
  | { status: 'applied'; record: MoveRecord }
  | { status: 'rejected'; reason: string }
  | { status: 'promotionRequired'; from: BoardSquare; to: BoardSquare }
  | { status: 'locked' };

interface EngineSnapshot {
  battleLog: MoveRecord[];
  fen: string;
  board: BoardPiece[];
  turn: PieceColor;
  status: GameStatus;
  history: MoveRecord[];
  lastMove: MoveRecord | null;
  hintArrows: { from: BoardSquare; to: BoardSquare } | null;
  tension: number;
}

export interface GameStore {
  fen: string;
  board: BoardPiece[];
  turn: PieceColor;
  status: GameStatus;
  history: MoveRecord[];
  lastMove: MoveRecord | null;
  tension: number;
  initialFen: string;
  selected: BoardSquare | null;
  legalTargets: LegalTarget[];
  pendingPromotion: PendingPromotion | null;
  mode: GameMode;
  playerColor: PieceColor;
  difficulty: BotLevel;
  cameraMode: CameraMode;
  isThinking: boolean;
  eventQueue: CinematicEvent[];
  activeEvent: CinematicEvent | null;
  isResolving: boolean;
  boardView: 'diorama' | 'board2d';
  banner: string | null;
  battleLog: MoveRecord[];
  ambience: AmbienceId;
  showEmblems: boolean;
  mission: MissionSpec | null;
  missionOutcome: MissionOutcome | null;
  clock: ClockState;
  selectSquare: (square: BoardSquare) => void;
  clearSelection: () => void;
  attemptMove: (from: BoardSquare, to: BoardSquare, promotion?: PromotionSymbol) => MoveOutcome;
  resolvePromotion: (piece: PromotionSymbol) => MoveOutcome;
  cancelPromotion: () => void;
  undoMove: () => void;
  newGame: (options?: NewGameOptions) => void;
  setDifficulty: (level: BotLevel) => void;
  setPlayerColor: (color: PieceColor) => void;
  setCameraMode: (mode: CameraMode) => void;
  setBoardView: (view: GameStore['boardView']) => void;
  setMode: (mode: GameMode) => void;
  requestBotMove: () => Promise<void>;
  completeActiveEvent: () => void;
  skipCinematics: () => void;
  dismissBanner: () => void;
  hint: () => BotSearchResult | null;
  hintArrows: { from: BoardSquare; to: BoardSquare } | null;
  hintPending: boolean;
  activeHint: TacticalHint | null;
  hintNeedsCoins: boolean;
  clearHint: () => void;
  applyHint: () => void;
  dismissHintCoins: () => void;
  requestHint: () => Promise<void>;
  loadFen: (fen: string) => void;
  setAmbience: (id: AmbienceId) => void;
  toggleEmblems: () => void;
  tickClock: (deltaMs: number) => void;
  rematch: () => void;
  resign: () => void;
  restoreGame: (save: SavedGame) => void;
}

export interface NewGameOptions {
  playerColor?: PieceColor;
  difficulty?: BotLevel;
  fen?: string;
  mode?: GameMode;
  ambience?: AmbienceId;
  mission?: MissionSpec | null;
  timeControl?: TimeControlId;
}

const session: {
  engine: ChessEngine;
  generation: number;
  botPromise: Promise<void> | null;
  botGeneration: number;
  config: NewGameOptions;
} = {
  engine: new ChessEngine(),
  generation: 0,
  botPromise: null,
  botGeneration: -1,
  config: {},
};

function withMissionStatus(status: GameStatus, mission: MissionSpec | null, outcome: MissionOutcome | null): GameStatus {
  if (!outcome || outcome.state !== 'cleared' || status.isGameOver) return status;
  const winner = mission?.playerColor ?? 'w';
  const reason: EndReason = outcome.reason === 'mission' ? 'mission' : 'checkmate';
  return {
    ...status,
    isGameOver: true,
    isCheckmate: false,
    isDraw: false,
    result: winner === 'w' ? 'white' : 'black',
    winner,
    endReason: reason,
  };
}

function describeBanner(record: MoveRecord): string {
  if (record.isCheckmate) return `¡Jaque mate! ${record.pieceName} sella la batalla en ${record.to}`;
  if (record.isCheck) return `${record.pieceName} da jaque al rey enemigo desde ${record.to}`;
  if (record.isCapture && record.capturedPieceName)
    return `${record.pieceName} derriba al ${record.capturedPieceName} en ${record.to}`;
  if (record.isPromotion && record.promotionPiece)
    return `Coronación: el peón asciende en ${record.to}`;
  if (record.isCastling) return `Enroque ${record.castlingSide === 'king' ? 'corto' : 'largo'} del ${record.pieceName}`;
  return `${record.pieceName} avanza a ${record.to}`;
}

function snapshotOf(engine: ChessEngine): EngineSnapshot {
  return {
    fen: engine.fen,
    board: engine.board(),
    turn: engine.turn,
    status: engine.status(),
    history: [...engine.history],
    battleLog: engine.history.filter((record) => record.isCapture),
    lastMove: engine.lastMove,
    hintArrows: null,
    tension: engine.turnTension(),
  };
}

export const useGameStore = create<GameStore>()((set, get) => ({
  ...snapshotOf(session.engine),
  hintPending: false,
  activeHint: null,
  hintNeedsCoins: false,
  boardView: 'diorama',
  initialFen: session.engine.initialFen,
  selected: null,
  legalTargets: [],
  pendingPromotion: null,
  mode: 'classic',
  playerColor: 'w',
  difficulty: 'caballero',
  cameraMode: 'tactical',
  isThinking: false,
  eventQueue: [],
  activeEvent: null,
  isResolving: false,
  banner: null,
  ambience: 'dawn',
  showEmblems: true,
  mission: null,
  missionOutcome: null,
  clock: createClock('unlimited'),

  selectSquare: (square) => {
    const state = get();
    if (state.isResolving || state.isThinking || state.status.isGameOver) return;
    if (state.pendingPromotion) return;

    if (state.selected && state.legalTargets.some((target) => target.square === square)) {
      get().attemptMove(state.selected, square);
      return;
    }

    const piece = session.engine.pieceAt(square);
    if (piece && piece.color === state.turn) {
      set({ selected: square, legalTargets: session.engine.legalTargets(square) });
      return;
    }
    set({ selected: null, legalTargets: [] });
  },

  clearSelection: () => set({ selected: null, legalTargets: [] }),

  attemptMove: (from, to, promotion) => {
    const state = get();
    if (state.isResolving || state.isThinking || state.status.isGameOver) return { status: 'locked' };
    if (!promotion && session.engine.requiresPromotion(from, to)) {
      set({ pendingPromotion: { from, to } });
      return { status: 'promotionRequired', from, to };
    }
    const boardBefore = session.engine.board();
    try {
      const record = session.engine.move({ from, to, promotion });
      const engineStatus = session.engine.status();
      const outcome = evaluateMission(state.mission, record, engineStatus);
      const status = withMissionStatus(engineStatus, state.mission, outcome);
      const events = state.boardView === 'board2d' ? [] : scaleCinematicSequence(
        buildCinematicSequence({
          record,
          boardBefore,
          status,
          matchOver: status.isGameOver,
        }),
        currentCinematic(),
      );
      const [first, ...rest] = events;
      set({
        ...snapshotOf(session.engine),
        status,
        missionOutcome: state.mission ? outcome : null,
        clock: { ...state.clock, running: state.clock.running && !status.isGameOver },
        selected: null,
        legalTargets: [],
        activeHint: null,
        hintArrows: null,
        pendingPromotion: null,
        eventQueue: rest,
        activeEvent: first ?? null,
        isResolving: Boolean(first),
        banner: describeBanner(record),
      });
      const playerWon =
        (status.result === 'white' && state.playerColor === 'w') ||
        (status.result === 'black' && state.playerColor === 'b');
      if (status.isGameOver && state.mode === 'classic' && playerWon) {
        useEconomyStore.getState().grantClassicWin();
      }
      if (!first) void get().requestBotMove();
      return { status: 'applied', record };
    } catch (error) {
      const reason = error instanceof ChessRuleError ? error.message : 'Movimiento rechazado por las leyes del reino';
      set({ banner: reason, selected: null, legalTargets: [] });
      return { status: 'rejected', reason };
    }
  },

  resolvePromotion: (piece) => {
    const pending = get().pendingPromotion;
    if (!pending) return { status: 'locked' };
    set({ pendingPromotion: null });
    return get().attemptMove(pending.from, pending.to, piece);
  },

  cancelPromotion: () => set({ pendingPromotion: null, selected: null, legalTargets: [] }),

  undoMove: () => {
    const state = get();
    if (session.engine.plyCount === 0) return;
    session.engine.undo();
    if (session.engine.plyCount > 0 && session.engine.turn !== state.playerColor) {
      session.engine.undo();
    }
    session.generation += 1;
    set({
      ...snapshotOf(session.engine),
      selected: null,
      legalTargets: [],
      pendingPromotion: null,
      eventQueue: [],
      activeEvent: null,
      isResolving: false,
      isThinking: false,
      missionOutcome: state.mission ? evaluateMission(state.mission, null, session.engine.status()) : null,
      banner: 'Jugada revertida por el Consejo de Guerra',
    });
  },

  newGame: (options = {}) => {
    const state = get();
    session.generation += 1;
    const fen = options.fen ?? STANDARD_FEN;
    session.engine = new ChessEngine(fen);
    const playerColor = options.playerColor ?? state.playerColor;
    const difficulty = options.difficulty ?? state.difficulty;
    const mode = options.mode ?? state.mode;
    const ambience = options.ambience ?? state.ambience;
    const mission = options.mission === undefined ? state.mission : options.mission;
    const timeControl = options.timeControl ?? state.clock.control;
    session.config = {
      playerColor,
      difficulty,
      fen,
      mode,
      ambience,
      mission,
      timeControl,
    };
    const status = session.engine.status();
    const outcome = mission ? evaluateMission(mission, null, status) : null;
    set({
      ...snapshotOf(session.engine),
      initialFen: session.engine.initialFen,
      playerColor,
      difficulty,
      mode,
      ambience,
      mission,
      missionOutcome: outcome,
      clock: createClock(timeControl),
      selected: null,
      legalTargets: [],
      pendingPromotion: null,
      eventQueue: [],
      activeEvent: null,
      isResolving: false,
      isThinking: false,
      banner: 'La batalla comienza',
    });
    if (session.engine.turn !== playerColor) {
      void get().requestBotMove();
    }
  },

  rematch: () => {
    get().newGame({ ...session.config });
  },

  resign: () => {
    const state = get();
    if (state.status.isGameOver) return;
    const winner: PieceColor = state.playerColor === 'w' ? 'b' : 'w';
    session.generation += 1;
    set({
      status: {
        ...state.status,
        isGameOver: true,
        isCheckmate: false,
        isDraw: false,
        result: winner === 'w' ? 'white' : 'black',
        winner,
        endReason: 'resignation',
      },
      eventQueue: [],
      activeEvent: null,
      isResolving: false,
      isThinking: false,
      clock: { ...state.clock, running: false },
      banner: 'Has entregado el estandarte',
    });
  },

  restoreGame: (save) => {
    const state = get();
    session.generation += 1;
    session.engine = new ChessEngine(save.initialFen);
    for (const move of replaySans(save.initialFen, save.sans)) {
      try {
        session.engine.move({ from: move.from, to: move.to, promotion: move.promotion });
      } catch {
        break;
      }
    }
    session.config = {
      playerColor: save.playerColor,
      difficulty: save.difficulty,
      fen: save.initialFen,
      mode: save.mode,
      ambience: save.ambience,
      mission: save.mission,
      timeControl: save.timeControl,
    };
    const status = session.engine.status();
    set({
      ...snapshotOf(session.engine),
      initialFen: save.initialFen,
      playerColor: save.playerColor,
      difficulty: save.difficulty,
      mode: save.mode,
      ambience: save.ambience,
      mission: save.mission,
      missionOutcome: save.mission ? evaluateMission(save.mission, null, status) : null,
      clock: createClock(save.timeControl),
      selected: null,
      legalTargets: [],
      pendingPromotion: null,
      eventQueue: [],
      activeEvent: null,
      isResolving: false,
      isThinking: false,
      banner: 'La crónica continúa donde la dejaste',
    });
    if (session.engine.turn !== state.playerColor && session.engine.turn !== save.playerColor) {
      void get().requestBotMove();
    }
  },

  setAmbience: (id) => set({ ambience: id }),

  toggleEmblems: () => set({ showEmblems: !get().showEmblems }),

  tickClock: (deltaMs) => {
    const state = get();
    if (!state.clock.running || state.status.isGameOver) return;
    if (state.isThinking || state.isResolving) return;
    if (state.turn !== state.playerColor) return;
    const next = advanceClock(state.clock, state.turn, deltaMs);
    const expired = expiredSide(next);
    if (!expired) {
      set({ clock: next });
      return;
    }
    const winner: PieceColor = expired === 'w' ? 'b' : 'w';
    const status: GameStatus = {
      ...state.status,
      isGameOver: true,
      isCheckmate: false,
      isDraw: false,
      result: winner === 'w' ? 'white' : 'black',
      winner,
      endReason: 'timeout',
    };
    set({
      clock: { ...next, running: false },
      status,
      banner:
        expired === state.playerColor
          ? 'Se agotó tu tiempo: el rival reclama el campo'
          : 'El rival se queda sin tiempo',
    });
  },

  setDifficulty: (level) => set({ difficulty: level }),

  setPlayerColor: (color) => set({ playerColor: color }),

  setCameraMode: (mode) => set({ cameraMode: mode }),

  setBoardView: (boardView) => {
    set({ boardView });
    if (boardView === 'board2d' && get().activeEvent) get().skipCinematics();
  },

  setMode: (mode) => set({ mode }),

  requestBotMove: () => {
    const state = get();
    if (session.botPromise && session.botGeneration === session.generation) return session.botPromise;
    if (state.isThinking || state.isResolving || state.status.isGameOver) return Promise.resolve();
    if (state.turn === state.playerColor) return Promise.resolve();

    const generation = session.generation;
    const profile = BOT_PROFILES[state.difficulty];
    set({ isThinking: true });

    const run = (async () => {
      try {
        const bot = new BotAI(state.difficulty);
        const result = await bot.searchAsync(state.fen, {
          maxDepth: profile.maxDepth,
          timeBudgetMs: profile.timeBudgetMs,
          maxNodes: profile.maxNodes,
          blunderWindowCp: profile.blunderWindowCp,
        });
        if (generation !== session.generation) return;
        set({ isThinking: false });
        if (!result) return;
        get().attemptMove(result.move.from, result.move.to, result.move.promotion);
      } catch (error) {
        if (generation !== session.generation) return;
        const reason = error instanceof Error ? error.message : 'La IA abandonó el campo';
        set({ isThinking: false, banner: `Error del comandante enemigo: ${reason}` });
      }
    })();

    session.botPromise = run;
    session.botGeneration = generation;
    void run.finally(() => {
      if (session.botPromise === run) session.botPromise = null;
    });
    return run;
  },

  completeActiveEvent: () => {
    const { eventQueue, activeEvent } = get();
    if (!activeEvent) return;
    const [next, ...rest] = eventQueue;
    set({
      activeEvent: next ?? null,
      eventQueue: rest,
      isResolving: Boolean(next),
      selected: null,
      legalTargets: [],
    });
    if (!next) {
      void get().requestBotMove();
    }
  },

  skipCinematics: () => {
    set({ eventQueue: [], activeEvent: null, isResolving: false, selected: null, legalTargets: [] });
    void get().requestBotMove();
  },

  dismissBanner: () => set({ banner: null }),

  hint: () => {
    const state = get();
    if (state.isResolving || state.isThinking || state.status.isGameOver) return null;
    const bot = new BotAI(state.difficulty);
    return bot.search(state.fen, { timeBudgetMs: 900, maxDepth: 3 });
  },

  requestHint: async () => {
    const state = get();
    if (state.hintPending || isBoardLocked(state) || state.turn !== state.playerColor) return;
    if (state.activeHint) {
      set({ hintArrows: null, activeHint: null });
      return;
    }
    const purchase = useEconomyStore.getState().requestHint();
    if (!purchase.granted) {
      set({ hintNeedsCoins: true });
      return;
    }
    const generation = session.generation;
    set({ hintPending: true });
    try {
      const hint = await analyzeBestHintAsync(state.fen, { depth: 4, timeBudgetMs: 650 });
      if (hint && session.generation === generation && get().fen === state.fen && !isBoardLocked(get())) {
        set({ hintArrows: { from: hint.best.from, to: hint.best.to }, activeHint: hint });
      }
    } finally {
      set({ hintPending: false });
    }
  },

  clearHint: () => set({ hintArrows: null, activeHint: null }),

  applyHint: () => {
    const state = get();
    const hint = state.activeHint;
    if (!hint) return;
    set({ hintArrows: null, activeHint: null, selected: hint.best.from, legalTargets: [] });
    get().attemptMove(hint.best.from, hint.best.to, (hint.best.promotion ?? 'q') as PromotionSymbol);
  },

  dismissHintCoins: () => set({ hintNeedsCoins: false }),

  loadFen: (fen) => {
    session.generation += 1;
    session.engine = new ChessEngine(fen);
    const mission = get().mission;
    const status = session.engine.status();
    set({
      ...snapshotOf(session.engine),
      initialFen: session.engine.initialFen,
      selected: null,
      legalTargets: [],
      pendingPromotion: null,
      eventQueue: [],
      activeEvent: null,
      isResolving: false,
      isThinking: false,
      missionOutcome: mission ? evaluateMission(mission, null, status) : null,
      banner: 'Posición cargada desde los archivos del reino',
    });
  },
}));

export function isBoardLocked(state: GameStore): boolean {
  return state.isResolving || state.isThinking || state.status.isGameOver;
}

export function engineInstance(): ChessEngine {
  return session.engine;
}
