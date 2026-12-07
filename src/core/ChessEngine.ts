import { Chess } from 'chess.js';
import type { Move, PieceSymbol } from 'chess.js';
import {
  PIECE_NAMES_ES,
  PIECE_VALUES,
  fileIndex,
  oppositeColor,
  rankIndex,
  squareFromCoords,
} from './constants';
import { FACTIONS, FACTION_BY_COLOR } from '../campaign/factions';
import { computeDrama } from './drama';
import type {
  BoardPiece,
  BoardSquare,
  EndReason,
  GameResult,
  GameStatus,
  LegalTarget,
  MoveKind,
  MoveRecord,
  MoveRequest,
  PieceColor,
  PieceType,
  PromotionSymbol,
} from './types';
import { ChessRuleError } from './types';

export const STANDARD_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

interface RawMoveInfo {
  move: Move;
  fenBefore: string;
  materialBefore: number;
}

function boardMaterial(chess: Chess): number {
  let balance = 0;
  const rows = chess.board();
  for (let rank = 0; rank < rows.length; rank += 1) {
    const row = rows[rank];
    for (let file = 0; file < row.length; file += 1) {
      const cell = row[file];
      if (!cell) continue;
      const value = PIECE_VALUES[cell.type];
      balance += cell.color === 'w' ? value : -value;
    }
  }
  return balance;
}

function capturedSquareFor(move: Move): BoardSquare | null {
  if (!move.captured) return null;
  if (move.isEnPassant()) {
    const toFile = fileIndex(move.to);
    const toRank = rankIndex(move.to);
    const pawnRank = move.color === 'w' ? toRank - 1 : toRank + 1;
    return squareFromCoords(toFile, pawnRank);
  }
  return move.to;
}

function moveKindOf(move: Move): MoveKind {
  if (move.isPromotion()) return move.captured ? 'promotionCapture' : 'promotion';
  if (move.isEnPassant()) return 'enPassant';
  if (move.isKingsideCastle()) return 'kingsideCastle';
  if (move.isQueensideCastle()) return 'queensideCastle';
  if (move.captured) return 'capture';
  if (move.isBigPawn()) return 'doublePawnPush';
  return 'quiet';
}

function promotionSymbolOf(move: Move): PieceType | null {
  if (!move.isPromotion() || !move.promotion) return null;
  return move.promotion;
}

export class ChessEngine {
  private chess: Chess;
  private records: MoveRecord[];
  private startFen: string;

  constructor(fen: string = STANDARD_FEN) {
    this.chess = this.createChess(fen);
    this.records = [];
    this.startFen = this.chess.fen();
  }

  private createChess(fen: string): Chess {
    try {
      return new Chess(fen);
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'FEN inválido';
      throw new ChessRuleError(`Posición inicial inválida: ${detail}`);
    }
  }

  get fen(): string {
    return this.chess.fen();
  }

  get initialFen(): string {
    return this.startFen;
  }

  get turn(): PieceColor {
    return this.chess.turn();
  }

  get fullmoveNumber(): number {
    return this.chess.moveNumber();
  }

  get plyCount(): number {
    return this.records.length;
  }

  get history(): readonly MoveRecord[] {
    return this.records;
  }

  get lastMove(): MoveRecord | null {
    return this.records.length > 0 ? this.records[this.records.length - 1] : null;
  }

  get materialBalance(): number {
    return boardMaterial(this.chess);
  }

  get positionKey(): string {
    return this.chess.hash();
  }

  positionAfterLast(): string {
    return this.chess.fen();
  }

  reset(fen: string = STANDARD_FEN): void {
    const fresh = this.createChess(fen);
    this.startFen = fresh.fen();
    this.chess = fresh;
    this.records = [];
  }

  loadPosition(fen: string): void {
    this.reset(fen);
  }

  clonePosition(): ChessEngine {
    const clone = new ChessEngine(this.chess.fen());
    clone.startFen = this.startFen;
    return clone;
  }

  board(): BoardPiece[] {
    const pieces: BoardPiece[] = [];
    for (const row of this.chess.board()) {
      for (const cell of row) {
        if (!cell) continue;
        pieces.push({
          square: cell.square,
          type: cell.type,
          color: cell.color,
          faction: FACTION_BY_COLOR[cell.color],
        });
      }
    }
    return pieces;
  }

  pieceAt(square: BoardSquare): BoardPiece | null {
    const cell = this.chess.get(square);
    if (!cell) return null;
    return {
      square,
      type: cell.type,
      color: cell.color,
      faction: FACTION_BY_COLOR[cell.color],
    };
  }

  kingSquare(color: PieceColor): BoardSquare | null {
    const found = this.chess.findPiece({ type: 'k', color });
    return found.length > 0 ? found[0] : null;
  }

  attackersOf(square: BoardSquare, by: PieceColor): BoardSquare[] {
    return this.chess.attackers(square, by);
  }

  isSquareAttacked(square: BoardSquare, by: PieceColor): boolean {
    return this.chess.isAttacked(square, by);
  }

  legalTargets(square: BoardSquare): LegalTarget[] {
    const piece = this.chess.get(square);
    if (!piece) return [];
    const raw = this.chess.moves({ square, verbose: true });
    const targets = new Map<string, LegalTarget>();
    for (const move of raw) {
      const occupant = this.chess.get(move.to);
      const existing = targets.get(move.to);
      const candidate: LegalTarget = {
        square: move.to,
        kind: move.captured ? 'capture' : 'move',
        piece: occupant ? occupant.type : null,
        isCastling: move.isKingsideCastle() || move.isQueensideCastle(),
        isEnPassant: move.isEnPassant(),
        promotion: move.isPromotion(),
      };
      if (!existing || (candidate.kind === 'capture' && existing.kind === 'move')) {
        targets.set(move.to, candidate);
      }
    }
    return [...targets.values()];
  }

  movesForSquare(square: BoardSquare): MoveRequest[] {
    return this.chess
      .moves({ square, verbose: true })
      .map((move) => ({
        from: move.from,
        to: move.to,
        promotion: move.promotion as PromotionSymbol | undefined,
      }));
  }

  allMoveRequests(): MoveRequest[] {
    return this.chess.moves({ verbose: true }).map((move) => ({
      from: move.from,
      to: move.to,
      promotion: move.promotion as PromotionSymbol | undefined,
    }));
  }

  requiresPromotion(from: BoardSquare, to: BoardSquare): boolean {
    return this.chess
      .moves({ square: from, verbose: true })
      .some((move) => move.to === to && move.isPromotion());
  }

  isLegalMove(from: BoardSquare, to: BoardSquare, promotion?: string): boolean {
    return this.chess
      .moves({ square: from, verbose: true })
      .some((move) => move.to === to && (!move.isPromotion() || move.promotion === (promotion ?? 'q')));
  }

  tryMove(request: MoveRequest): MoveRecord | null {
    try {
      return this.move(request);
    } catch (error) {
      if (error instanceof ChessRuleError) return null;
      throw error;
    }
  }

  move(request: MoveRequest): MoveRecord {
    const piece = this.chess.get(request.from);
    if (!piece) {
      throw new ChessRuleError(`No hay ninguna pieza en ${request.from}`, request.from, request.to);
    }
    if (piece.color !== this.chess.turn()) {
      throw new ChessRuleError(
        `La pieza de ${request.from} no pertenece al bando en movimiento`,
        request.from,
        request.to,
      );
    }
    let legalTargets: Move[];
    try {
      legalTargets = this.chess.moves({ square: request.from, verbose: true });
    } catch {
      throw new ChessRuleError(`Movimiento ilegal de ${request.from} a ${request.to}`, request.from, request.to);
    }
    const matching = legalTargets.filter((move) => move.to === request.to);
    if (matching.length === 0) {
      throw new ChessRuleError(`Movimiento ilegal de ${request.from} a ${request.to}`, request.from, request.to);
    }
    const needsPromotion = matching.some((move) => move.isPromotion());
    if (needsPromotion && !request.promotion) {
      throw new ChessRuleError(
        `El peón de ${request.from} debe coronar al alcanzar ${request.to}`,
        request.from,
        request.to,
      );
    }
    const promotion = needsPromotion ? (request.promotion ?? 'q') : undefined;
    const info = this.applyMove(request.from, request.to, promotion);
    return this.recordFrom(info);
  }

  private applyMove(from: BoardSquare, to: BoardSquare, promotion?: string): RawMoveInfo {
    const fenBefore = this.chess.fen();
    const materialBefore = boardMaterial(this.chess);
    let move: Move;
    try {
      move = this.chess.move({ from, to, promotion });
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'movimiento rechazado';
      throw new ChessRuleError(detail, from, to);
    }
    return { move, fenBefore, materialBefore };
  }

  private recordFrom(info: RawMoveInfo): MoveRecord {
    const { move, fenBefore, materialBefore } = info;
    const materialAfter = boardMaterial(this.chess);
    const promotion = promotionSymbolOf(move);
    const capturedSquare = capturedSquareFor(move);
    const isCheck = this.chess.isCheck();
    const isCheckmate = this.chess.isCheckmate();
    const isStalemate = this.chess.isStalemate();
    const drama = computeDrama({
      attacker: move.piece,
      capturedPiece: move.captured ?? null,
      isCheck,
      isCheckmate,
      isStalemate,
      isCastling: move.isKingsideCastle() || move.isQueensideCastle(),
      isEnPassant: move.isEnPassant(),
      isPromotion: move.isPromotion(),
      promotionPiece: promotion,
      materialSwing: materialAfter - materialBefore,
    });
    const record: MoveRecord = {
      index: this.records.length,
      fullmove: move.color === 'w' ? this.chess.moveNumber() : this.chess.moveNumber() - 1,
      san: move.san,
      lan: move.lan,
      from: move.from,
      to: move.to,
      piece: move.piece,
      pieceName: PIECE_NAMES_ES[move.piece],
      color: move.color,
      kind: moveKindOf(move),
      isCapture: Boolean(move.captured),
      isEnPassant: move.isEnPassant(),
      isCastling: move.isKingsideCastle() || move.isQueensideCastle(),
      castlingSide: move.isKingsideCastle() ? 'king' : move.isQueensideCastle() ? 'queen' : null,
      isPromotion: move.isPromotion(),
      promotionPiece: promotion,
      isCheck,
      isCheckmate,
      isStalemate,
      isDraw: this.chess.isDraw(),
      capturedPiece: (move.captured as PieceSymbol | undefined) ?? null,
      capturedPieceName: move.captured ? PIECE_NAMES_ES[move.captured] : null,
      capturedSquare,
      isDoublePawnPush: move.isBigPawn(),
      fenBefore,
      fenAfter: this.chess.fen(),
      materialBalanceBefore: materialBefore,
      materialBalanceAfter: materialAfter,
      drama,
    };
    this.records.push(record);
    return record;
  }

  undo(): MoveRecord | null {
    if (this.records.length === 0) return null;
    const undone = this.chess.undo();
    if (!undone) return null;
    const record = this.records.pop() ?? null;
    return record;
  }

  undoPlies(plies: number): MoveRecord[] {
    const undone: MoveRecord[] = [];
    for (let i = 0; i < plies; i += 1) {
      const record = this.undo();
      if (!record) break;
      undone.push(record);
    }
    return undone;
  }

  status(): GameStatus {
    const isCheckmate = this.chess.isCheckmate();
    const isStalemate = this.chess.isStalemate();
    const isInsufficientMaterial = this.chess.isInsufficientMaterial();
    const isThreefoldRepetition = this.chess.isThreefoldRepetition();
    const isFiftyMoveRule = this.chess.isDrawByFiftyMoves();
    const isDraw = this.chess.isDraw();
    const isGameOver = this.chess.isGameOver();
    const turn = this.chess.turn();

    let result: GameResult = 'ongoing';
    let winner: PieceColor | null = null;
    let endReason: EndReason = 'ongoing';

    if (isCheckmate) {
      result = turn === 'w' ? 'black' : 'white';
      winner = oppositeColor(turn);
      endReason = 'checkmate';
    } else if (isGameOver) {
      result = 'draw';
      endReason = isStalemate
        ? 'stalemate'
        : isInsufficientMaterial
          ? 'insufficientMaterial'
          : isThreefoldRepetition
            ? 'threefoldRepetition'
            : 'fiftyMoveRule';
    }

    return {
      turn,
      fullmove: this.chess.moveNumber(),
      inCheck: this.chess.isCheck(),
      isCheckmate,
      isStalemate,
      isDraw,
      isInsufficientMaterial,
      isThreefoldRepetition,
      isFiftyMoveRule,
      isGameOver,
      result,
      winner,
      endReason,
      materialBalance: this.materialBalance,
    };
  }

  turnTension(): number {
    const moves = this.chess.moves({ verbose: true });
    if (moves.length === 0) return this.chess.isCheckmate() ? 1 : 0.25;
    let captures = 0;
    let promotions = 0;
    let checks = 0;
    let highest = 0;
    for (const move of moves) {
      if (move.captured) {
        captures += 1;
        highest = Math.max(highest, PIECE_VALUES[move.captured]);
      }
      if (move.isPromotion()) promotions += 1;
      if (move.san.includes('+') || move.san.includes('#')) checks += 1;
    }
    const captureRatio = captures / moves.length;
    const checkRatio = checks / moves.length;
    const heavy = highest / PIECE_VALUES.q;
    return Math.min(1, captureRatio * 0.4 + checkRatio * 0.3 + heavy * 0.2 + promotions * 0.1);
  }

  pgn(): string {
    this.chess.setHeader('Event', 'Crónicas del Trono Fracturado');
    this.chess.setHeader('Site', 'Reino de Valdrak');
    this.chess.setHeader('White', FACTIONS[FACTION_BY_COLOR.w].name);
    this.chess.setHeader('Black', FACTIONS[FACTION_BY_COLOR.b].name);
    return this.chess.pgn({ maxWidth: 78, newline: '\n' });
  }

  ascii(): string {
    return this.chess.ascii();
  }

  perft(depth: number): number {
    return this.chess.perft(depth);
  }

  raw(): Chess {
    return this.chess;
  }

  snapshot(): {
    fen: string;
    turn: PieceColor;
    board: BoardPiece[];
    status: GameStatus;
    history: MoveRecord[];
  } {
    return {
      fen: this.fen,
      turn: this.turn,
      board: this.board(),
      status: this.status(),
      history: [...this.records],
    };
  }
}

export function squareShade(square: BoardSquare): 'light' | 'dark' {
  return (fileIndex(square) + rankIndex(square)) % 2 === 0 ? 'dark' : 'light';
}
