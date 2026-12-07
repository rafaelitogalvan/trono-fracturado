import { create } from 'zustand';
import { buildCinematicSequence } from '../animation/events';
import type { CinematicEvent } from '../animation/events';
import { BOT_PROFILES, BotAI } from '../core/BotAI';
import type { BotLevel, BotSearchResult } from '../core/BotAI';
import { ChessEngine, STANDARD_FEN } from '../core/ChessEngine';
import type {
  BoardPiece,
  BoardSquare,
  CameraMode,
  GameMode,
  GameStatus,
  LegalTarget,
  MoveRecord,
  PieceColor,
  PromotionSymbol,
} from '../core/types';
import { ChessRuleError } from '../core/types';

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
  fen: string;
  board: BoardPiece[];
  turn: PieceColor;
  status: GameStatus;
  history: MoveRecord[];
  lastMove: MoveRecord | null;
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
  banner: string | null;
  battleLog: MoveRecord[];
  selectSquare: (square: BoardSquare) => void;
  clearSelection: () => void;
  attemptMove: (from: BoardSquare, to: BoardSquare, promotion?: PromotionSymbol) => MoveOutcome;
  resolvePromotion: (piece: PromotionSymbol) => MoveOutcome;
  cancelPromotion: () => void;
  undoMove: () => void;
  newGame: (options?: NewGameOptions) => void;
  setDifficulty: (level: BotLevel) => void;
  setCameraMode: (mode: CameraMode) => void;
  setMode: (mode: GameMode) => void;
  requestBotMove: () => Promise<void>;
  completeActiveEvent: () => void;
  skipCinematics: () => void;
  dismissBanner: () => void;
  hint: () => BotSearchResult | null;
  loadFen: (fen: string) => void;
}

export interface NewGameOptions {
  playerColor?: PieceColor;
  difficulty?: BotLevel;
  fen?: string;
  mode?: GameMode;
}

const session: {
  engine: ChessEngine;
  generation: number;
  botPromise: Promise<void> | null;
  botGeneration: number;
} = {
  engine: new ChessEngine(),
  generation: 0,
  botPromise: null,
  botGeneration: -1,
};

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
    lastMove: engine.lastMove,
    tension: engine.turnTension(),
  };
}

export const useGameStore = create<GameStore>()((set, get) => ({
  ...snapshotOf(session.engine),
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
  battleLog: [],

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
      const status = session.engine.status();
      const events = buildCinematicSequence({
        record,
        boardBefore,
        status,
        matchOver: status.isGameOver,
      });
      const [first, ...rest] = events;
      set({
        ...snapshotOf(session.engine),
        selected: null,
        legalTargets: [],
        pendingPromotion: null,
        eventQueue: rest,
        activeEvent: first ?? null,
        isResolving: Boolean(first),
        banner: describeBanner(record),
        battleLog: record.isCapture ? [...get().battleLog, record] : get().battleLog,
      });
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
    if (state.isResolving || session.engine.plyCount === 0) return;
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
      banner: 'Jugada revertida por el Consejo de Guerra',
    });
  },

  newGame: (options = {}) => {
    const state = get();
    session.generation += 1;
    session.engine = new ChessEngine(options.fen ?? STANDARD_FEN);
    const playerColor = options.playerColor ?? state.playerColor;
    const difficulty = options.difficulty ?? state.difficulty;
    const mode = options.mode ?? state.mode;
    set({
      ...snapshotOf(session.engine),
      initialFen: session.engine.initialFen,
      playerColor,
      difficulty,
      mode,
      selected: null,
      legalTargets: [],
      pendingPromotion: null,
      eventQueue: [],
      activeEvent: null,
      isResolving: false,
      isThinking: false,
      banner: 'La batalla comienza',
      battleLog: [],
    });
    if (session.engine.turn !== playerColor) {
      void get().requestBotMove();
    }
  },

  setDifficulty: (level) => set({ difficulty: level }),

  setCameraMode: (mode) => set({ cameraMode: mode }),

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
    });
    if (!next) {
      void get().requestBotMove();
    }
  },

  skipCinematics: () => {
    set({ eventQueue: [], activeEvent: null, isResolving: false });
    void get().requestBotMove();
  },

  dismissBanner: () => set({ banner: null }),

  hint: () => {
    const state = get();
    if (state.isResolving || state.isThinking || state.status.isGameOver) return null;
    const bot = new BotAI(state.difficulty);
    return bot.search(state.fen, { timeBudgetMs: 900, maxDepth: 3 });
  },

  loadFen: (fen) => {
    session.generation += 1;
    session.engine = new ChessEngine(fen);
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
