import type { GameStatus, MoveRecord, PieceColor, PieceType } from '../core/types';
import type { SoundId } from './SoundEngine';

export interface SoundCue {
  id: SoundId;
  intensity: number;
}

const CAPTURE_CUE: Record<PieceType, SoundId> = {
  p: 'clash',
  n: 'clash',
  b: 'arcane',
  r: 'siege',
  q: 'arcane',
  k: 'clash',
};

function intensityFor(drama: number): number {
  return Math.min(1.3, 0.62 + drama * 0.7);
}

function winnerColor(status: GameStatus): PieceColor | null {
  if (status.result === 'white') return 'w';
  if (status.result === 'black') return 'b';
  return null;
}

export function cuesForMove(record: MoveRecord, playerColor: PieceColor): SoundCue[] {
  const intensity = intensityFor(record.drama.total);
  const cues: SoundCue[] = [];
  if (record.isCapture) {
    cues.push({ id: CAPTURE_CUE[record.piece], intensity });
    if (record.capturedPiece === 'q' || record.capturedPiece === 'k') {
      cues.push({ id: 'siege', intensity: Math.min(1.3, intensity + 0.15) });
    }
  } else if (record.isPromotion) {
    cues.push({ id: 'promotion', intensity });
  } else if (record.isCastling) {
    cues.push({ id: 'stone', intensity: 0.7 });
    cues.push({ id: 'ui', intensity: 1 });
  } else {
    cues.push({ id: 'stone', intensity: 0.72 });
  }
  if (record.isCheckmate) {
    const won = record.color === playerColor;
    cues.push({ id: won ? 'fanfare' : 'defeat', intensity: 1.2 });
  } else if (record.isCheck) {
    cues.push({ id: 'horn', intensity: 1 });
  }
  return cues;
}

export function cuesForGameOver(status: GameStatus, playerColor: PieceColor): SoundCue[] {
  if (!status.isGameOver) return [];
  const winner = winnerColor(status);
  if (!winner) return [{ id: 'horn', intensity: 0.9 }];
  return [{ id: winner === playerColor ? 'fanfare' : 'defeat', intensity: 1.15 }];
}
