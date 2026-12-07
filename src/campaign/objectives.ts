import type { GameStatus, MoveRecord, PieceColor, PieceType } from '../core/types';
import type { Chapter, ObjectiveKind } from './chapters';

export interface MissionSpec {
  chapterId: string | null;
  kind: ObjectiveKind;
  label: string;
  targetPiece: PieceType | null;
  playerColor: PieceColor;
}

export type MissionState = 'active' | 'cleared' | 'failed';

export interface MissionOutcome {
  state: MissionState;
  headline: string;
  detail: string;
  reason: 'checkmate' | 'mission' | 'stalemate' | 'draw' | 'ongoing';
}

export function missionFromChapter(chapter: Chapter): MissionSpec {
  return {
    chapterId: chapter.id,
    kind: chapter.objective.kind,
    label: chapter.objective.label,
    targetPiece: chapter.objective.targetPiece ?? null,
    playerColor: chapter.objective.playerColor,
  };
}

export function huntTargetLabel(target: PieceType | null): string {
  switch (target) {
    case 'q':
      return 'la dama enemiga';
    case 'r':
      return 'la torre enemiga';
    case 'b':
      return 'el alfil enemigo';
    case 'n':
      return 'el caballo enemigo';
    case 'p':
      return 'el peón enemigo';
    case 'k':
      return 'el rey enemigo';
    default:
      return 'el objetivo designado';
  }
}

function winnerOf(status: GameStatus, playerColor: PieceColor): MissionState {
  if (!status.isGameOver) return 'active';
  if (status.result === 'draw') return 'failed';
  return status.result === (playerColor === 'w' ? 'white' : 'black') ? 'cleared' : 'failed';
}

export function evaluateMission(
  mission: MissionSpec | null,
  record: MoveRecord | null,
  status: GameStatus,
): MissionOutcome {
  if (!mission) {
    if (!status.isGameOver) {
      return { state: 'active', headline: 'Batalla campal', detail: 'Sin objetivo especial.', reason: 'ongoing' };
    }
    return {
      state: 'cleared',
      headline: 'Fin de la batalla',
      detail: 'La partida ha terminado bajo las leyes del reino.',
      reason: status.endReason === 'checkmate' ? 'checkmate' : status.endReason === 'stalemate' ? 'stalemate' : 'draw',
    };
  }

  if (mission.kind === 'hunt') {
    const hunted =
      record !== null &&
      record.isCapture &&
      record.color === mission.playerColor &&
      mission.targetPiece !== null &&
      record.capturedPiece === mission.targetPiece;
    if (hunted) {
      return {
        state: 'cleared',
        headline: `¡${mission.label} cumplida!`,
        detail: `Has capturado ${huntTargetLabel(mission.targetPiece)} en ${record.to}.`,
        reason: 'mission',
      };
    }
    if (status.isGameOver) {
      const state = winnerOf(status, mission.playerColor);
      return {
        state,
        headline: state === 'cleared' ? `¡${mission.label} cumplida!` : 'El objetivo se ha perdido',
        detail:
          state === 'cleared'
            ? 'El comandante enemigo ha caído.'
            : 'La partida terminó antes de que la caza se completara.',
        reason: status.endReason === 'checkmate' ? 'checkmate' : status.endReason === 'stalemate' ? 'stalemate' : 'draw',
      };
    }
    return {
      state: 'active',
      headline: mission.label,
      detail: `Captura ${huntTargetLabel(mission.targetPiece)} para cerrar el capítulo.`,
      reason: 'ongoing',
    };
  }

  if (!status.isGameOver) {
    return {
      state: 'active',
      headline: mission.label,
      detail: 'Da jaque mate al comandante enemigo.',
      reason: 'ongoing',
    };
  }

  const state = winnerOf(status, mission.playerColor);
  return {
    state,
    headline: state === 'cleared' ? `¡${mission.label} cumplida!` : 'El reino sigue en manos del usurpador',
    detail:
      state === 'cleared'
        ? 'El rey enemigo ha caído con las reglas de siempre.'
        : status.result === 'draw'
          ? 'El campo queda en tablas: ninguna ley corona a un vencedor.'
          : 'Tu rey ha caído. La crónica espera otra intentona.',
    reason: status.endReason === 'checkmate' ? 'checkmate' : status.endReason === 'stalemate' ? 'stalemate' : 'draw',
  };
}

export function isMissionCleared(outcome: MissionOutcome): boolean {
  return outcome.state === 'cleared';
}
