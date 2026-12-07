export const EMPTY = 0;
export const PAWN = 1;
export const KNIGHT = 2;
export const BISHOP = 3;
export const ROOK = 4;
export const QUEEN = 5;
export const KING = 6;

export const WHITE = 0;
export const BLACK = 8;

export const CASTLE_WK = 1;
export const CASTLE_WQ = 2;
export const CASTLE_BK = 4;
export const CASTLE_BQ = 8;

export const CASTLE_NONE = 0;
export const CASTLE_KING = 1;
export const CASTLE_QUEEN = 2;

const KNIGHT_OFFSETS = [-18, -33, -31, -14, 18, 33, 31, 14];
const BISHOP_OFFSETS = [-17, -15, 15, 17];
const ROOK_OFFSETS = [-16, -1, 1, 16];
const KING_OFFSETS = [-17, -16, -15, -1, 1, 15, 16, 17];

const PIECE_FROM_FEN: Record<string, number> = {
  p: PAWN,
  n: KNIGHT,
  b: BISHOP,
  r: ROOK,
  q: QUEEN,
  k: KING,
};

const FEN_FROM_PIECE: Record<number, string> = {
  [PAWN]: 'p',
  [KNIGHT]: 'n',
  [BISHOP]: 'b',
  [ROOK]: 'r',
  [QUEEN]: 'q',
  [KING]: 'k',
};

export interface DecodedMove {
  from: number;
  to: number;
  promotion: number;
  enPassant: boolean;
  castle: number;
  captured: number;
}

export function encodeMove(
  from: number,
  to: number,
  promotion = 0,
  enPassant = 0,
  castle = CASTLE_NONE,
  captured = 0,
): number {
  return from | (to << 8) | (promotion << 16) | (enPassant << 19) | (castle << 20) | (captured << 22);
}

export const moveFrom = (move: number): number => move & 0xff;
export const moveTo = (move: number): number => (move >>> 8) & 0xff;
export const movePromotion = (move: number): number => (move >>> 16) & 7;
export const moveIsEnPassant = (move: number): boolean => ((move >>> 19) & 1) === 1;
export const moveCastle = (move: number): number => (move >>> 20) & 3;
export const moveCaptured = (move: number): number => (move >>> 22) & 15;
export const moveIsTactical = (move: number): boolean =>
  moveCaptured(move) !== 0 || movePromotion(move) !== 0;

export function pieceTypeOf(piece: number): number {
  return piece & 7;
}

export function pieceColorOf(piece: number): number {
  return piece & 8;
}

export function fileOf(square: number): number {
  return square & 7;
}

export function rankOf(square: number): number {
  return square >>> 4;
}

export function squareName(square: number): string {
  return `${String.fromCharCode(97 + fileOf(square))}${rankOf(square) + 1}`;
}

export function squareFromName(name: string): number {
  const file = name.charCodeAt(0) - 97;
  const rank = name.charCodeAt(1) - 49;
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return -1;
  return rank * 16 + file;
}

export interface UndoEntry {
  castling: number;
  epSquare: number;
  halfmoves: number;
}

export class Position {
  board: Int8Array;
  turn: number;
  castling: number;
  epSquare: number;
  halfmoves: number;
  fullmoves: number;
  kings: number[];
  private undoStack: UndoEntry[];

  constructor(fen?: string) {
    this.board = new Int8Array(128);
    this.turn = WHITE;
    this.castling = CASTLE_NONE;
    this.epSquare = -1;
    this.halfmoves = 0;
    this.fullmoves = 1;
    this.kings = [-1, -1];
    this.undoStack = [];
    if (fen) this.load(fen);
    else this.load('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  }

  load(fen: string): void {
    const parts = fen.trim().split(/\s+/);
    if (parts.length < 4) throw new Error(`FEN incompleto: ${fen}`);
    this.board.fill(EMPTY);
    const rows = parts[0].split('/');
    if (rows.length !== 8) throw new Error(`FEN inválido: ${parts[0]}`);
    for (let row = 0; row < 8; row += 1) {
      const rank = 7 - row;
      let file = 0;
      for (const char of rows[row]) {
        const digit = Number.parseInt(char, 10);
        if (!Number.isNaN(digit)) {
          file += digit;
          continue;
        }
        const type = PIECE_FROM_FEN[char.toLowerCase()];
        if (!type) throw new Error(`Pieza desconocida en FEN: ${char}`);
        const color = char === char.toUpperCase() ? WHITE : BLACK;
        if (file > 7) throw new Error(`FEN inválido en la fila ${row}`);
        const square = rank * 16 + file;
        this.board[square] = type | color;
        if (type === KING) this.kings[color === WHITE ? 0 : 1] = square;
        file += 1;
      }
    }
    this.turn = parts[1] === 'b' ? BLACK : WHITE;
    this.castling = CASTLE_NONE;
    if (parts[2].includes('K')) this.castling |= CASTLE_WK;
    if (parts[2].includes('Q')) this.castling |= CASTLE_WQ;
    if (parts[2].includes('k')) this.castling |= CASTLE_BK;
    if (parts[2].includes('q')) this.castling |= CASTLE_BQ;
    this.epSquare = parts[3] === '-' ? -1 : squareFromName(parts[3]);
    this.halfmoves = parts[4] ? Number.parseInt(parts[4], 10) : 0;
    this.fullmoves = parts[5] ? Number.parseInt(parts[5], 10) : 1;
    this.undoStack = [];
  }

  fen(): string {
    const rows: string[] = [];
    for (let rank = 7; rank >= 0; rank -= 1) {
      let row = '';
      let empty = 0;
      for (let file = 0; file < 8; file += 1) {
        const piece = this.board[rank * 16 + file];
        if (piece === EMPTY) {
          empty += 1;
          continue;
        }
        if (empty > 0) {
          row += empty;
          empty = 0;
        }
        const letter = FEN_FROM_PIECE[pieceTypeOf(piece)];
        row += pieceColorOf(piece) === WHITE ? letter.toUpperCase() : letter;
      }
      if (empty > 0) row += empty;
      rows.push(row);
    }
    const castling =
      `${this.castling & CASTLE_WK ? 'K' : ''}${this.castling & CASTLE_WQ ? 'Q' : ''}` +
      `${this.castling & CASTLE_BK ? 'k' : ''}${this.castling & CASTLE_BQ ? 'q' : ''}`;
    const ep = this.epSquare >= 0 ? squareName(this.epSquare) : '-';
    return `${rows.join('/')} ${this.turn === WHITE ? 'w' : 'b'} ${castling || '-'} ${ep} ${this.halfmoves} ${this.fullmoves}`;
  }

  clone(): Position {
    const copy = new Position(this.fen());
    return copy;
  }

  isAttacked(square: number, byColor: number): boolean {
    const board = this.board;
    const pawnSource = byColor === WHITE ? -16 : 16;
    const pa = square + pawnSource - 1;
    if (!(pa & 0x88) && board[pa] === (PAWN | byColor)) return true;
    const pb = square + pawnSource + 1;
    if (!(pb & 0x88) && board[pb] === (PAWN | byColor)) return true;

    for (const offset of KNIGHT_OFFSETS) {
      const target = square + offset;
      if (!(target & 0x88) && board[target] === (KNIGHT | byColor)) return true;
    }
    for (const offset of KING_OFFSETS) {
      const target = square + offset;
      if (!(target & 0x88) && board[target] === (KING | byColor)) return true;
    }
    for (const offset of ROOK_OFFSETS) {
      let target = square + offset;
      while (!(target & 0x88)) {
        const piece = board[target];
        if (piece !== EMPTY) {
          if (piece === (ROOK | byColor) || piece === (QUEEN | byColor)) return true;
          break;
        }
        target += offset;
      }
    }
    for (const offset of BISHOP_OFFSETS) {
      let target = square + offset;
      while (!(target & 0x88)) {
        const piece = board[target];
        if (piece !== EMPTY) {
          if (piece === (BISHOP | byColor) || piece === (QUEEN | byColor)) return true;
          break;
        }
        target += offset;
      }
    }
    return false;
  }

  inCheck(): boolean {
    const kingSquare = this.kings[this.turn === WHITE ? 0 : 1];
    if (kingSquare < 0) return false;
    return this.isAttacked(kingSquare, this.turn ^ 8);
  }

  pieceAt(square: number): number {
    return this.board[square];
  }

  private addPawnMove(moves: number[], from: number, to: number, captured: number, enPassant: number): void {
    const promotionRank = this.turn === WHITE ? 7 : 0;
    if (rankOf(to) === promotionRank) {
      for (const promotion of [QUEEN, ROOK, BISHOP, KNIGHT]) {
        moves.push(encodeMove(from, to, promotion, enPassant, CASTLE_NONE, captured));
      }
      return;
    }
    moves.push(encodeMove(from, to, 0, enPassant, CASTLE_NONE, captured));
  }

  private generatePawnMoves(moves: number[], from: number): void {
    const board = this.board;
    const direction = this.turn === WHITE ? 16 : -16;
    const startRank = this.turn === WHITE ? 1 : 6;
    const one = from + direction;
    if (board[one] === EMPTY) {
      this.addPawnMove(moves, from, one, 0, 0);
      const two = from + direction * 2;
      if (rankOf(from) === startRank && board[two] === EMPTY) {
        moves.push(encodeMove(from, two));
      }
    }
    for (const side of [-1, 1]) {
      const target = one + side;
      if (target & 0x88) continue;
      const victim = board[target];
      if (victim !== EMPTY && pieceColorOf(victim) !== this.turn) {
        this.addPawnMove(moves, from, target, pieceTypeOf(victim), 0);
      } else if (victim === EMPTY && target === this.epSquare) {
        this.addPawnMove(moves, from, target, PAWN, 1);
      }
    }
  }

  private generateSlidingMoves(moves: number[], from: number, offsets: readonly number[]): void {
    const board = this.board;
    for (const offset of offsets) {
      let target = from + offset;
      while (!(target & 0x88)) {
        const piece = board[target];
        if (piece === EMPTY) {
          moves.push(encodeMove(from, target));
        } else {
          if (pieceColorOf(piece) !== this.turn) {
            moves.push(encodeMove(from, target, 0, 0, CASTLE_NONE, pieceTypeOf(piece)));
          }
          break;
        }
        target += offset;
      }
    }
  }

  private generateStepMoves(moves: number[], from: number, offsets: readonly number[]): void {
    const board = this.board;
    for (const offset of offsets) {
      const target = from + offset;
      if (target & 0x88) continue;
      const piece = board[target];
      if (piece === EMPTY) {
        moves.push(encodeMove(from, target));
      } else if (pieceColorOf(piece) !== this.turn) {
        moves.push(encodeMove(from, target, 0, 0, CASTLE_NONE, pieceTypeOf(piece)));
      }
    }
  }

  private generateCastling(moves: number[], from: number): void {
    const board = this.board;
    if (this.turn === WHITE) {
      if (this.castling & CASTLE_WK) {
        if (
          board[5] === EMPTY &&
          board[6] === EMPTY &&
          board[7] === (ROOK | WHITE) &&
          !this.isAttacked(4, BLACK) &&
          !this.isAttacked(5, BLACK) &&
          !this.isAttacked(6, BLACK)
        ) {
          moves.push(encodeMove(from, 6, 0, 0, CASTLE_KING));
        }
      }
      if (this.castling & CASTLE_WQ) {
        if (
          board[3] === EMPTY &&
          board[2] === EMPTY &&
          board[1] === EMPTY &&
          board[0] === (ROOK | WHITE) &&
          !this.isAttacked(4, BLACK) &&
          !this.isAttacked(3, BLACK) &&
          !this.isAttacked(2, BLACK)
        ) {
          moves.push(encodeMove(from, 2, 0, 0, CASTLE_QUEEN));
        }
      }
      return;
    }
    if (this.castling & CASTLE_BK) {
      if (
        board[117] === EMPTY &&
        board[118] === EMPTY &&
        board[119] === (ROOK | BLACK) &&
        !this.isAttacked(116, WHITE) &&
        !this.isAttacked(117, WHITE) &&
        !this.isAttacked(118, WHITE)
      ) {
        moves.push(encodeMove(from, 118, 0, 0, CASTLE_KING));
      }
    }
    if (this.castling & CASTLE_BQ) {
      if (
        board[115] === EMPTY &&
        board[114] === EMPTY &&
        board[113] === EMPTY &&
        board[112] === (ROOK | BLACK) &&
        !this.isAttacked(116, WHITE) &&
        !this.isAttacked(115, WHITE) &&
        !this.isAttacked(114, WHITE)
      ) {
        moves.push(encodeMove(from, 114, 0, 0, CASTLE_QUEEN));
      }
    }
  }

  generatePseudoLegalMoves(): number[] {
    const moves: number[] = [];
    const board = this.board;
    for (let square = 0; square < 128; square += 1) {
      if (square & 0x88) {
        square += 7;
        continue;
      }
      const piece = board[square];
      if (piece === EMPTY || pieceColorOf(piece) !== this.turn) continue;
      switch (pieceTypeOf(piece)) {
        case PAWN:
          this.generatePawnMoves(moves, square);
          break;
        case KNIGHT:
          this.generateStepMoves(moves, square, KNIGHT_OFFSETS);
          break;
        case BISHOP:
          this.generateSlidingMoves(moves, square, BISHOP_OFFSETS);
          break;
        case ROOK:
          this.generateSlidingMoves(moves, square, ROOK_OFFSETS);
          break;
        case QUEEN:
          this.generateSlidingMoves(moves, square, [...ROOK_OFFSETS, ...BISHOP_OFFSETS]);
          break;
        case KING:
          this.generateStepMoves(moves, square, KING_OFFSETS);
          this.generateCastling(moves, square);
          break;
        default:
          break;
      }
    }
    return moves;
  }

  generateLegalMoves(): number[] {
    const pseudo = this.generatePseudoLegalMoves();
    const legal: number[] = [];
    const mover = this.turn;
    for (const move of pseudo) {
      this.make(move);
      if (!this.isKingAttacked(mover)) legal.push(move);
      this.unmake(move);
    }
    return legal;
  }

  isKingAttacked(color: number): boolean {
    const kingSquare = this.kings[color === WHITE ? 0 : 1];
    if (kingSquare < 0) return true;
    return this.isAttacked(kingSquare, color ^ 8);
  }

  make(move: number): void {
    const from = moveFrom(move);
    const to = moveTo(move);
    const promotion = movePromotion(move);
    const castle = moveCastle(move);
    const captured = moveCaptured(move);
    const board = this.board;
    const piece = board[from];
    const color = pieceColorOf(piece);

    this.undoStack.push({ castling: this.castling, epSquare: this.epSquare, halfmoves: this.halfmoves });

    if (moveIsEnPassant(move)) {
      const victimSquare = color === WHITE ? to - 16 : to + 16;
      board[victimSquare] = EMPTY;
      this.halfmoves = 0;
    } else if (captured !== 0) {
      this.halfmoves = 0;
    } else if (pieceTypeOf(piece) === PAWN) {
      this.halfmoves = 0;
    } else {
      this.halfmoves += 1;
    }

    board[to] = promotion !== 0 ? promotion | color : piece;
    board[from] = EMPTY;

    if (pieceTypeOf(piece) === KING) {
      this.kings[color === WHITE ? 0 : 1] = to;
      if (castle === CASTLE_KING) {
        const rookFrom = color === WHITE ? 7 : 119;
        const rookTo = color === WHITE ? 5 : 117;
        board[rookTo] = board[rookFrom];
        board[rookFrom] = EMPTY;
      } else if (castle === CASTLE_QUEEN) {
        const rookFrom = color === WHITE ? 0 : 112;
        const rookTo = color === WHITE ? 3 : 115;
        board[rookTo] = board[rookFrom];
        board[rookFrom] = EMPTY;
      }
    }

    if (color === WHITE) {
      if (from === 4) this.castling &= ~(CASTLE_WK | CASTLE_WQ);
      if (from === 0 || to === 0) this.castling &= ~CASTLE_WQ;
      if (from === 7 || to === 7) this.castling &= ~CASTLE_WK;
    } else {
      if (from === 116) this.castling &= ~(CASTLE_BK | CASTLE_BQ);
      if (from === 112 || to === 112) this.castling &= ~CASTLE_BQ;
      if (from === 119 || to === 119) this.castling &= ~CASTLE_BK;
    }

    this.epSquare = -1;
    if (pieceTypeOf(piece) === PAWN && Math.abs(to - from) === 32) {
      this.epSquare = (from + to) >> 1;
    }

    this.turn = this.turn === WHITE ? BLACK : WHITE;
    if (this.turn === WHITE) this.fullmoves += 1;
  }

  unmake(move: number): void {
    const entry = this.undoStack.pop();
    const from = moveFrom(move);
    const to = moveTo(move);
    const promotion = movePromotion(move);
    const castle = moveCastle(move);
    const captured = moveCaptured(move);
    const board = this.board;

    this.turn = this.turn === WHITE ? BLACK : WHITE;
    if (this.turn === BLACK) this.fullmoves -= 1;
    if (entry) {
      this.castling = entry.castling;
      this.epSquare = entry.epSquare;
      this.halfmoves = entry.halfmoves;
    }

    const piece = promotion !== 0 ? PAWN | this.turn : board[to];
    board[from] = piece;
    board[to] = captured !== 0 ? captured | (this.turn ^ 8) : EMPTY;

    if (pieceTypeOf(piece) === KING) {
      this.kings[this.turn === WHITE ? 0 : 1] = from;
      if (castle === CASTLE_KING) {
        const rookFrom = this.turn === WHITE ? 7 : 119;
        const rookTo = this.turn === WHITE ? 5 : 117;
        board[rookFrom] = board[rookTo];
        board[rookTo] = EMPTY;
      } else if (castle === CASTLE_QUEEN) {
        const rookFrom = this.turn === WHITE ? 0 : 112;
        const rookTo = this.turn === WHITE ? 3 : 115;
        board[rookFrom] = board[rookTo];
        board[rookTo] = EMPTY;
      }
    }

    if (moveIsEnPassant(move)) {
      const victimSquare = this.turn === WHITE ? to - 16 : to + 16;
      board[to] = EMPTY;
      board[victimSquare] = PAWN | (this.turn ^ 8);
    }
  }

  perft(depth: number): number {
    if (depth === 0) return 1;
    const moves = this.generatePseudoLegalMoves();
    const mover = this.turn;
    let nodes = 0;
    for (const move of moves) {
      this.make(move);
      if (!this.isKingAttacked(mover)) nodes += depth === 1 ? 1 : this.perft(depth - 1);
      this.unmake(move);
    }
    return nodes;
  }
}
