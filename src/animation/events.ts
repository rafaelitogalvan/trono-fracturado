import type {
  BoardSquare,
  BoardPiece,
  DramaticScore,
  GameStatus,
  MoveRecord,
  PieceColor,
  PieceType,
} from '../core/types';

export type MarchStyle = 'march' | 'gallop' | 'glide' | 'royal' | 'siege';

export type ChoreographyId =
  | 'cleave'
  | 'lanceCharge'
  | 'arcaneBolt'
  | 'siegeShot'
  | 'royalTeleport'
  | 'royalExecution';

export interface CinematicEventBase {
  id: string;
  kind: CinematicEventKind;
  durationMs: number;
  priority: number;
  drama: number;
}

export type CinematicEventKind =
  | 'traverse'
  | 'duel'
  | 'castle'
  | 'promotion'
  | 'check'
  | 'checkmate'
  | 'matchEnd';

export interface TraverseEvent extends CinematicEventBase {
  kind: 'traverse';
  from: BoardSquare;
  to: BoardSquare;
  piece: PieceType;
  color: PieceColor;
  style: MarchStyle;
  dustTrail: boolean;
}

export interface DuelEvent extends CinematicEventBase {
  kind: 'duel';
  attacker: BoardPiece;
  defender: BoardPiece;
  attackerTarget: BoardSquare;
  defenderSquare: BoardSquare;
  choreography: ChoreographyId;
  focusMs: number;
  executionMs: number;
  impactMs: number;
  hitStopMs: number;
  cameraShake: number;
  debrisBurst: number;
  dramaScore: DramaticScore;
}

export interface CastleEvent extends CinematicEventBase {
  kind: 'castle';
  color: PieceColor;
  side: 'king' | 'queen';
  king: { from: BoardSquare; to: BoardSquare };
  rook: { from: BoardSquare; to: BoardSquare };
}

export interface PromotionEvent extends CinematicEventBase {
  kind: 'promotion';
  square: BoardSquare;
  color: PieceColor;
  from: PieceType;
  to: PieceType;
}

export interface CheckEvent extends CinematicEventBase {
  kind: 'check';
  kingSquare: BoardSquare;
  color: PieceColor;
  attacker: BoardSquare;
}

export interface CheckmateEvent extends CinematicEventBase {
  kind: 'checkmate';
  kingSquare: BoardSquare;
  color: PieceColor;
  winner: PieceColor;
}

export interface MatchEndEvent extends CinematicEventBase {
  kind: 'matchEnd';
  result: GameStatus['result'];
  reason: GameStatus['endReason'];
}

export type CinematicEvent =
  | TraverseEvent
  | DuelEvent
  | CastleEvent
  | PromotionEvent
  | CheckEvent
  | CheckmateEvent
  | MatchEndEvent;

const MARCH_STYLE: Record<PieceType, MarchStyle> = {
  p: 'march',
  n: 'gallop',
  b: 'glide',
  r: 'siege',
  q: 'royal',
  k: 'royal',
};

const CHOREOGRAPHY: Record<PieceType, ChoreographyId> = {
  p: 'cleave',
  n: 'lanceCharge',
  b: 'arcaneBolt',
  r: 'siegeShot',
  q: 'royalTeleport',
  k: 'royalExecution',
};

const DUEL_DURATION_MS = 2200;
const HIT_STOP_MS = 60;

function traverseDuration(style: MarchStyle, distance: number): number {
  const base = style === 'gallop' ? 520 : style === 'siege' ? 780 : style === 'royal' ? 640 : 600;
  return Math.round(base + distance * 34);
}

function squareDistance(from: BoardSquare, to: BoardSquare): number {
  const dx = Math.abs(from.charCodeAt(0) - to.charCodeAt(0));
  const dy = Math.abs(from.charCodeAt(1) - to.charCodeAt(1));
  return Math.max(dx, dy);
}

export interface BuildSequenceInput {
  record: MoveRecord;
  boardBefore: BoardPiece[];
  status: GameStatus;
  matchOver: boolean;
}

export function buildCinematicSequence(input: BuildSequenceInput): CinematicEvent[] {
  const { record, boardBefore, status, matchOver } = input;
  const events: CinematicEvent[] = [];
  let order = 0;
  const nextId = (kind: CinematicEventKind): string => `${record.index}-${order++}-${kind}`;
  const attackedSquare = record.capturedSquare ?? record.to;

  if (record.isCapture) {
    const attacker = boardBefore.find((piece) => piece.square === record.from) ?? null;
    const defender = boardBefore.find((piece) => piece.square === attackedSquare) ?? null;
    if (attacker && defender) {
      const duration = DUEL_DURATION_MS + Math.round(record.drama.total * 400);
      events.push({
        id: nextId('duel'),
        kind: 'duel',
        durationMs: duration,
        priority: 90 + Math.round(record.drama.total * 9),
        drama: record.drama.total,
        attacker,
        defender,
        attackerTarget: record.to,
        defenderSquare: attackedSquare,
        choreography: CHOREOGRAPHY[attacker.type],
        focusMs: 460,
        executionMs: 980,
        impactMs: duration - 760,
        hitStopMs: HIT_STOP_MS,
        cameraShake: 0.18 + record.drama.total * 0.42,
        debrisBurst: Math.round(90 + record.drama.total * 260),
        dramaScore: record.drama,
      });
    }
  } else if (record.isCastling) {
    const rank = record.color === 'w' ? '1' : '8';
    const kingTo = record.castlingSide === 'king' ? `g${rank}` : `c${rank}`;
    const rookFrom = record.castlingSide === 'king' ? `h${rank}` : `a${rank}`;
    const rookTo = record.castlingSide === 'king' ? `f${rank}` : `d${rank}`;
    events.push({
      id: nextId('castle'),
      kind: 'castle',
      durationMs: 1500,
      priority: 60,
      drama: record.drama.total,
      color: record.color,
      side: record.castlingSide ?? 'king',
      king: { from: record.from, to: kingTo as BoardSquare },
      rook: { from: rookFrom as BoardSquare, to: rookTo as BoardSquare },
    });
  } else {
    events.push({
      id: nextId('traverse'),
      kind: 'traverse',
      durationMs: traverseDuration(MARCH_STYLE[record.piece], squareDistance(record.from, record.to)),
      priority: 20,
      drama: record.drama.total,
      from: record.from,
      to: record.to,
      piece: record.piece,
      color: record.color,
      style: MARCH_STYLE[record.piece],
      dustTrail: record.piece !== 'b',
    });
  }

  if (record.isPromotion && record.promotionPiece) {
    events.push({
      id: nextId('promotion'),
      kind: 'promotion',
      durationMs: 1200,
      priority: 70,
      drama: record.drama.total,
      square: record.to,
      color: record.color,
      from: 'p',
      to: record.promotionPiece,
    });
  }

  if (record.isCheckmate) {
    events.push({
      id: nextId('checkmate'),
      kind: 'checkmate',
      durationMs: 2600,
      priority: 110,
      drama: 1,
      kingSquare: findKing(boardBefore, status.turn) ?? record.to,
      color: status.turn,
      winner: status.winner ?? (record.color === 'w' ? 'b' : 'w'),
    });
  } else if (record.isCheck) {
    events.push({
      id: nextId('check'),
      kind: 'check',
      durationMs: 900,
      priority: 80,
      drama: record.drama.total,
      kingSquare: findKing(boardBefore, status.turn) ?? record.to,
      color: status.turn,
      attacker: record.to,
    });
  }

  if (matchOver) {
    events.push({
      id: nextId('matchEnd'),
      kind: 'matchEnd',
      durationMs: 600,
      priority: 120,
      drama: 1,
      result: status.result,
      reason: status.endReason,
    });
  }

  return events.sort((a, b) => a.priority - b.priority);
}

function findKing(pieces: BoardPiece[], color: PieceColor): BoardSquare | null {
  const king = pieces.find((piece) => piece.type === 'k' && piece.color === color);
  return king ? king.square : null;
}
