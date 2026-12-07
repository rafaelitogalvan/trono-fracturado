import type { CinematicEvent } from '../animation/events';
import type { EndReason, GameStatus, MoveRecord, PieceColor } from '../core/types';

export interface TurnIndicator {
  turn: PieceColor;
  label: string;
  isCombat: boolean;
}

export function eventActorColor(event: CinematicEvent | null): PieceColor | null {
  if (!event) return null;
  switch (event.kind) {
    case 'duel':
      return event.attacker.color;
    case 'traverse':
    case 'castle':
    case 'promotion':
    case 'check':
      return event.color;
    case 'checkmate':
      return event.winner;
    default:
      return null;
  }
}

export function resolveTurnIndicator(input: {
  turn: PieceColor;
  status: GameStatus;
  isResolving: boolean;
  activeEvent: CinematicEvent | null;
  isThinking: boolean;
}): TurnIndicator {
  const { turn, status, isResolving, activeEvent, isThinking } = input;

  if (status.isCheckmate) return { turn, label: 'Jaque mate', isCombat: false };
  if (status.isStalemate) return { turn, label: 'Ahogado · tablas', isCombat: false };
  if (status.isDraw) return { turn, label: 'Tablas', isCombat: false };

  if (isResolving && activeEvent) {
    const actor = eventActorColor(activeEvent) ?? turn;
    const label = activeEvent.kind === 'duel' ? 'Captura en curso' : 'Combate en curso';
    return { turn: actor, label, isCombat: true };
  }

  if (status.inCheck) return { turn, label: '¡Jaque al rey!', isCombat: false };
  if (isThinking) return { turn, label: 'El rival medita su jugada…', isCombat: false };
  return {
    turn,
    label: turn === 'w' ? 'Turno de la Orden del Alba' : 'Turno de la Legión de Ceniza',
    isCombat: false,
  };
}

export function lastMoveLabel(record: MoveRecord | null): string {
  if (!record) return 'Sin jugadas';
  const separator = record.color === 'w' ? '.' : '...';
  return `${record.fullmove}${separator} ${record.san}`;
}

export interface DockAction {
  kind: 'skip' | 'pause';
  label: string;
  title: string;
}

export function dockAction(isResolving: boolean): DockAction {
  if (isResolving) {
    return { kind: 'skip', label: 'Saltar cinemática', title: 'Saltar la cinemática en curso' };
  }
  return { kind: 'pause', label: 'Pausa', title: 'Pausa (Esc)' };
}

const END_REASON: Record<EndReason, string> = {
  checkmate: 'Jaque mate',
  stalemate: 'Rey ahogado',
  insufficientMaterial: 'Material insuficiente',
  threefoldRepetition: 'Repetición triple',
  fiftyMoveRule: 'Regla de los cincuenta movimientos',
  timeout: 'Tiempo agotado',
  mission: 'Objetivo de campaña cumplido',
  resignation: 'Abandono del comandante',
  ongoing: 'Batalla en curso',
};

export function endReasonLabel(reason: EndReason): string {
  return END_REASON[reason] ?? 'Fin de la batalla';
}

export function battleSummary(history: MoveRecord[]): { turns: number; captures: MoveRecord[]; checks: number } {
  const captures = history.filter((record) => record.isCapture);
  const checks = history.filter((record) => record.isCheck || record.isCheckmate).length;
  const turns = history.length === 0 ? 0 : Math.ceil(history.length / 2);
  return { turns, captures, checks };
}
