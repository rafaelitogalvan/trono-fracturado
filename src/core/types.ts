import type { Color, PieceSymbol, Square } from 'chess.js';

export type PieceType = PieceSymbol;
export type PieceColor = Color;
export type BoardSquare = Square;
export type FactionId = 'dawn' | 'ash';

export type MoveKind =
  | 'quiet'
  | 'doublePawnPush'
  | 'capture'
  | 'enPassant'
  | 'kingsideCastle'
  | 'queensideCastle'
  | 'promotion'
  | 'promotionCapture';

export type CastlingSide = 'king' | 'queen';

export type DramaticLabel = 'calm' | 'tension' | 'clash' | 'epic' | 'apocalypse';

export interface DramaticScore {
  total: number;
  label: DramaticLabel;
  capture: number;
  check: number;
  mate: number;
  promotion: number;
  castling: number;
  enPassant: number;
  materialSwing: number;
}

export interface BoardPiece {
  square: BoardSquare;
  type: PieceType;
  color: PieceColor;
  faction: FactionId;
}

export interface LegalTarget {
  square: BoardSquare;
  kind: 'move' | 'capture';
  piece: PieceType | null;
  isCastling: boolean;
  isEnPassant: boolean;
  promotion: boolean;
}

export interface MoveMetadata {
  san: string;
  lan: string;
  from: BoardSquare;
  to: BoardSquare;
  piece: PieceType;
  pieceName: string;
  color: PieceColor;
  kind: MoveKind;
  isCapture: boolean;
  isEnPassant: boolean;
  isCastling: boolean;
  castlingSide: CastlingSide | null;
  isPromotion: boolean;
  promotionPiece: PieceType | null;
  isCheck: boolean;
  isCheckmate: boolean;
  isStalemate: boolean;
  isDraw: boolean;
  capturedPiece: PieceType | null;
  capturedPieceName: string | null;
  capturedSquare: BoardSquare | null;
  isDoublePawnPush: boolean;
  fenBefore: string;
  fenAfter: string;
  materialBalanceBefore: number;
  materialBalanceAfter: number;
  drama: DramaticScore;
}

export interface MoveRecord extends MoveMetadata {
  index: number;
  fullmove: number;
}

export type GameResult = 'ongoing' | 'white' | 'black' | 'draw';

export type EndReason =
  | 'checkmate'
  | 'stalemate'
  | 'insufficientMaterial'
  | 'threefoldRepetition'
  | 'fiftyMoveRule'
  | 'timeout'
  | 'mission'
  | 'resignation'
  | 'ongoing';

export interface GameStatus {
  turn: PieceColor;
  fullmove: number;
  inCheck: boolean;
  isCheckmate: boolean;
  isStalemate: boolean;
  isDraw: boolean;
  isInsufficientMaterial: boolean;
  isThreefoldRepetition: boolean;
  isFiftyMoveRule: boolean;
  isGameOver: boolean;
  result: GameResult;
  winner: PieceColor | null;
  endReason: EndReason;
  materialBalance: number;
}

export type GameMode = 'classic' | 'campaign';

export type CameraMode = 'tactical' | 'topdown' | 'orbital';

export type PromotionSymbol = 'q' | 'r' | 'b' | 'n';

export interface MoveRequest {
  from: BoardSquare;
  to: BoardSquare;
  promotion?: PromotionSymbol;
}

export class ChessRuleError extends Error {
  readonly from: BoardSquare | null;
  readonly to: BoardSquare | null;

  constructor(message: string, from: BoardSquare | null = null, to: BoardSquare | null = null) {
    super(message);
    this.name = 'ChessRuleError';
    this.from = from;
    this.to = to;
  }
}
