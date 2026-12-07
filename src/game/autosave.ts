import { Chess } from 'chess.js';
import type { AmbienceId } from '../campaign/ambience';
import { AMBIENCES } from '../campaign/ambience';
import type { MissionSpec } from '../campaign/objectives';
import { TIME_CONTROLS } from '../campaign/tempo';
import type { TimeControlId } from '../campaign/tempo';
import { BOT_LEVELS } from '../core/BotAI';
import type { BotLevel } from '../core/BotAI';
import { STANDARD_FEN } from '../core/ChessEngine';
import type { BoardSquare, GameMode, PieceColor, PromotionSymbol } from '../core/types';

export const AUTOSAVE_KEY = 'trono-fracturado.autosave.v1';
export const AUTOSAVE_VERSION = 1;

export interface SavedGame {
  version: number;
  fen: string;
  initialFen: string;
  sans: string[];
  playerColor: PieceColor;
  difficulty: BotLevel;
  mode: GameMode;
  ambience: AmbienceId;
  mission: MissionSpec | null;
  timeControl: TimeControlId;
  updatedAt: number;
}

function storage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function isColor(value: unknown): value is PieceColor {
  return value === 'w' || value === 'b';
}

function isDifficulty(value: unknown): value is BotLevel {
  return typeof value === 'string' && (BOT_LEVELS as string[]).includes(value);
}

const PIECE_TYPES_LIST = ['p', 'n', 'b', 'r', 'q', 'k'] as const;

function sanitizeMission(value: unknown): MissionSpec | null {
  if (typeof value !== 'object' || value === null) return null;
  const candidate = value as Partial<MissionSpec>;
  if (candidate.chapterId !== null && typeof candidate.chapterId !== 'string') return null;
  if (candidate.kind !== 'checkmate' && candidate.kind !== 'hunt') return null;
  if (typeof candidate.label !== 'string') return null;
  if (!isColor(candidate.playerColor)) return null;
  const targetPiece =
    typeof candidate.targetPiece === 'string' &&
    (PIECE_TYPES_LIST as readonly string[]).includes(candidate.targetPiece)
      ? (candidate.targetPiece as MissionSpec['targetPiece'])
      : null;
  return {
    chapterId: (candidate.chapterId as string | null) ?? null,
    kind: candidate.kind,
    label: candidate.label,
    targetPiece,
    playerColor: candidate.playerColor,
  };
}

export function sanitizeSavedGame(raw: unknown): SavedGame | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const candidate = raw as Partial<SavedGame>;
  if (typeof candidate.fen !== 'string' || candidate.fen.length < 8) return null;
  const sans = Array.isArray(candidate.sans)
    ? candidate.sans.filter((san): san is string => typeof san === 'string')
    : [];
  const mode: GameMode = candidate.mode === 'campaign' ? 'campaign' : 'classic';
  return {
    version: AUTOSAVE_VERSION,
    fen: candidate.fen,
    initialFen: typeof candidate.initialFen === 'string' ? candidate.initialFen : STANDARD_FEN,
    sans,
    playerColor: isColor(candidate.playerColor) ? candidate.playerColor : 'w',
    difficulty: isDifficulty(candidate.difficulty) ? candidate.difficulty : 'caballero',
    mode,
    ambience:
      typeof candidate.ambience === 'string' && candidate.ambience in AMBIENCES
        ? (candidate.ambience as AmbienceId)
        : 'dawn',
    mission: mode === 'campaign' ? sanitizeMission(candidate.mission) : null,
    timeControl:
      typeof candidate.timeControl === 'string' && candidate.timeControl in TIME_CONTROLS
        ? (candidate.timeControl as TimeControlId)
        : 'unlimited',
    updatedAt: typeof candidate.updatedAt === 'number' && Number.isFinite(candidate.updatedAt) ? candidate.updatedAt : 0,
  };
}

export function saveGame(save: Omit<SavedGame, 'version' | 'updatedAt'>): SavedGame {
  const record: SavedGame = { ...save, version: AUTOSAVE_VERSION, updatedAt: Date.now() };
  const store = storage();
  if (store) {
    try {
      store.setItem(AUTOSAVE_KEY, JSON.stringify(record));
    } catch {
      return record;
    }
  }
  return record;
}

export function loadGame(): SavedGame | null {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    return sanitizeSavedGame(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function clearGame(): void {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(AUTOSAVE_KEY);
  } catch {
    return;
  }
}

export interface ReplayedMove {
  from: BoardSquare;
  to: BoardSquare;
  promotion?: PromotionSymbol;
  san: string;
}

export function replaySans(initialFen: string, sans: string[]): ReplayedMove[] {
  const moves: ReplayedMove[] = [];
  let chess: Chess;
  try {
    chess = new Chess(initialFen);
  } catch {
    return moves;
  }
  for (const san of sans) {
    try {
      const move = chess.move(san);
      moves.push({
        from: move.from as BoardSquare,
        to: move.to as BoardSquare,
        promotion: move.promotion as PromotionSymbol | undefined,
        san: move.san,
      });
    } catch {
      return moves;
    }
  }
  return moves;
}

export function describeSavedGame(save: SavedGame | null): string {
  if (!save) return 'Sin batalla guardada';
  const plies = save.sans.length;
  if (plies === 0) return 'Batalla preparada';
  const turns = Math.ceil(plies / 2);
  return `Turno ${turns} · ${plies} jugada${plies === 1 ? '' : 's'}`;
}
