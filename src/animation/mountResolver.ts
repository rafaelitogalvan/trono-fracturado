import type { BoardSquare } from '../core/types';
import { useGameStore } from '../store/useGameStore';

export function resolveMountSquare(square: BoardSquare): BoardSquare {
  const event = useGameStore.getState().activeEvent;
  if (!event) return square;
  switch (event.kind) {
    case 'traverse':
      return square === event.to ? event.from : square;
    case 'duel':
      return square === event.attackerTarget ? event.attacker.square : square;
    case 'castle':
      if (square === event.king.to) return event.king.from;
      if (square === event.rook.to) return event.rook.from;
      return square;
    default:
      return square;
  }
}
