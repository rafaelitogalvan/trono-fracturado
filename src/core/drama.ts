import { PIECE_VALUES } from './constants';
import type { DramaticLabel, DramaticScore, PieceType } from './types';

export interface DramaInput {
  attacker: PieceType;
  capturedPiece: PieceType | null;
  isCheck: boolean;
  isCheckmate: boolean;
  isStalemate: boolean;
  isCastling: boolean;
  isEnPassant: boolean;
  isPromotion: boolean;
  promotionPiece: PieceType | null;
  materialSwing: number;
}

const CAPTURE_DRAMA: Record<PieceType, number> = {
  p: 0.14,
  n: 0.26,
  b: 0.28,
  r: 0.38,
  q: 0.62,
  k: 0.5,
};

const CASTLE_DRAMA = 0.09;
const EN_PASSANT_DRAMA = 0.16;
const CHECK_DRAMA = 0.2;
const SWING_DRAMA_SCALE = 1 / 900;

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

export function dramaLabel(total: number): DramaticLabel {
  if (total < 0.15) return 'calm';
  if (total < 0.35) return 'tension';
  if (total < 0.6) return 'clash';
  if (total < 0.85) return 'epic';
  return 'apocalypse';
}

export function computeDrama(input: DramaInput): DramaticScore {
  const capture = input.capturedPiece ? CAPTURE_DRAMA[input.capturedPiece] : 0;
  const check = input.isCheck && !input.isCheckmate ? CHECK_DRAMA : 0;
  const mate = input.isCheckmate ? 1 : input.isStalemate ? 0.45 : 0;
  const promotion = input.isPromotion
    ? 0.22 + (input.promotionPiece ? (PIECE_VALUES[input.promotionPiece] / PIECE_VALUES.q) * 0.35 : 0)
    : 0;
  const castling = input.isCastling ? CASTLE_DRAMA : 0;
  const enPassant = input.isEnPassant ? EN_PASSANT_DRAMA : 0;
  const materialSwing = clamp01(Math.abs(input.materialSwing) * SWING_DRAMA_SCALE);

  const attackerWeight = input.attacker === 'q' || input.attacker === 'k' ? 0.06 : 0;
  const raw =
    capture + check + mate + promotion + castling + enPassant + materialSwing * 0.5 + attackerWeight;
  const total = clamp01(mate >= 1 ? 1 : raw);

  return {
    total,
    label: dramaLabel(total),
    capture,
    check,
    mate,
    promotion,
    castling,
    enPassant,
    materialSwing,
  };
}
