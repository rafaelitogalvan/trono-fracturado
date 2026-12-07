import { PIECE_VALUES } from '../constants';
import { pieceSquareBonusRC } from '../pieceSquareTables';
import type { PieceColor, PieceType } from '../types';
import {
  BISHOP,
  BLACK,
  KING,
  KNIGHT,
  PAWN,
  QUEEN,
  ROOK,
  WHITE,
  fileOf,
  pieceColorOf,
  pieceTypeOf,
  rankOf,
} from './position';
import type { Position } from './position';

export const START_NON_PAWN_MATERIAL = 6400;

const BISHOP_PAIR_BONUS = 32;
const ROOK_OPEN_FILE_BONUS = 20;
const ROOK_SEMI_OPEN_FILE_BONUS = 10;
const DOUBLED_PAWN_PENALTY = 14;
const ISOLATED_PAWN_PENALTY = 16;
const PASSED_PAWN_BONUS = 16;
const PASSED_PAWN_RANK_BONUS = 6;
const KING_SHIELD_PAWN_BONUS = 11;
const KING_SHIELD_GAP_PENALTY = 7;
const TEMPO_BONUS = 8;

const TYPE_LETTER: Record<number, PieceType> = {
  [PAWN]: 'p',
  [KNIGHT]: 'n',
  [BISHOP]: 'b',
  [ROOK]: 'r',
  [QUEEN]: 'q',
  [KING]: 'k',
};

const pieceSquares: number[] = [];
const pieceCodes: number[] = [];
const whitePawns: number[] = [];
const blackPawns: number[] = [];
const whiteRooks: number[] = [];
const blackRooks: number[] = [];

function colorLetter(color: number): PieceColor {
  return color === WHITE ? 'w' : 'b';
}

export function evaluateAbsolute(pos: Position): number {
  const board = pos.board;
  pieceSquares.length = 0;
  pieceCodes.length = 0;
  whitePawns.length = 0;
  blackPawns.length = 0;
  whiteRooks.length = 0;
  blackRooks.length = 0;

  let nonPawnMaterial = 0;
  let whiteBishops = 0;
  let blackBishops = 0;

  for (let square = 0; square < 128; square += 1) {
    if (square & 0x88) {
      square += 7;
      continue;
    }
    const piece = board[square];
    if (piece === 0) continue;
    const type = pieceTypeOf(piece);
    const color = pieceColorOf(piece);
    pieceSquares.push(square);
    pieceCodes.push(piece);
    if (type !== PAWN && type !== KING) nonPawnMaterial += PIECE_VALUES[TYPE_LETTER[type]];
    if (type === PAWN) {
      if (color === WHITE) whitePawns.push(square);
      else blackPawns.push(square);
    } else if (type === ROOK) {
      if (color === WHITE) whiteRooks.push(square);
      else blackRooks.push(square);
    } else if (type === BISHOP) {
      if (color === WHITE) whiteBishops += 1;
      else blackBishops += 1;
    }
  }

  const endgameWeight = 1 - Math.min(1, nonPawnMaterial / START_NON_PAWN_MATERIAL);
  let score = 0;

  for (let i = 0; i < pieceSquares.length; i += 1) {
    const square = pieceSquares[i];
    const piece = pieceCodes[i];
    const type = pieceTypeOf(piece);
    const value =
      PIECE_VALUES[TYPE_LETTER[type]] +
      pieceSquareBonusRC(TYPE_LETTER[type], fileOf(square), rankOf(square), colorLetter(pieceColorOf(piece)), endgameWeight);
    score += pieceColorOf(piece) === WHITE ? value : -value;
  }

  if (whiteBishops >= 2) score += BISHOP_PAIR_BONUS;
  if (blackBishops >= 2) score -= BISHOP_PAIR_BONUS;

  const whitePawnFiles = countFiles(whitePawns);
  const blackPawnFiles = countFiles(blackPawns);

  for (const rook of whiteRooks) {
    const file = fileOf(rook);
    if (whitePawnFiles[file] === 0) {
      score += blackPawnFiles[file] === 0 ? ROOK_OPEN_FILE_BONUS : ROOK_SEMI_OPEN_FILE_BONUS;
    }
  }
  for (const rook of blackRooks) {
    const file = fileOf(rook);
    if (blackPawnFiles[file] === 0) {
      score -= whitePawnFiles[file] === 0 ? ROOK_OPEN_FILE_BONUS : ROOK_SEMI_OPEN_FILE_BONUS;
    }
  }

  score += pawnStructure(whitePawns, whitePawnFiles, blackPawns, true);
  score -= pawnStructure(blackPawns, blackPawnFiles, whitePawns, false);

  score += kingShield(pos.kings[0], whitePawns, WHITE, endgameWeight);
  score -= kingShield(pos.kings[1], blackPawns, BLACK, endgameWeight);

  return score;
}

function countFiles(pawns: number[]): Uint8Array {
  const files = new Uint8Array(8);
  for (const square of pawns) files[fileOf(square)] += 1;
  return files;
}

function pawnStructure(own: number[], ownFiles: Uint8Array, enemy: number[], isWhite: boolean): number {
  let score = 0;
  for (const square of own) {
    const file = fileOf(square);
    const rank = rankOf(square);
    if (ownFiles[file] > 1) score -= DOUBLED_PAWN_PENALTY;
    const left = file > 0 ? ownFiles[file - 1] : 0;
    const right = file < 7 ? ownFiles[file + 1] : 0;
    if (left === 0 && right === 0) score -= ISOLATED_PAWN_PENALTY;
    let blocked = false;
    for (const other of enemy) {
      if (Math.abs(fileOf(other) - file) > 1) continue;
      if (isWhite ? rankOf(other) > rank : rankOf(other) < rank) {
        blocked = true;
        break;
      }
    }
    if (!blocked) {
      const progress = isWhite ? rank : 7 - rank;
      score += PASSED_PAWN_BONUS + progress * PASSED_PAWN_RANK_BONUS;
    }
  }
  return score;
}

function kingShield(kingSquare: number, pawns: number[], color: number, endgameWeight: number): number {
  if (kingSquare < 0 || endgameWeight > 0.92) return 0;
  const kingFile = fileOf(kingSquare);
  const kingRank = rankOf(kingSquare);
  const shieldRank = color === WHITE ? kingRank + 1 : kingRank - 1;
  if (shieldRank < 0 || shieldRank > 7) return 0;
  let score = 0;
  for (let offset = -1; offset <= 1; offset += 1) {
    const file = kingFile + offset;
    if (file < 0 || file > 7) continue;
    const target = shieldRank * 16 + file;
    const hasShield = pawns.includes(target);
    score += hasShield ? KING_SHIELD_PAWN_BONUS : -KING_SHIELD_GAP_PENALTY;
  }
  return score * (1 - endgameWeight);
}

export function evaluateRelative(pos: Position): number {
  const absolute = evaluateAbsolute(pos);
  const relative = pos.turn === WHITE ? absolute : -absolute;
  return relative + TEMPO_BONUS;
}

export const EVAL_COLORS = { WHITE, BLACK };
