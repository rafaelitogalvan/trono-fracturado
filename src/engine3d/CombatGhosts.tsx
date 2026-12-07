import { useSyncExternalStore } from 'react';
import type { JSX } from 'react';
import { ghostRegistry } from '../animation/CombatDirector';
import type { BoardPiece } from '../core/types';
import { Piece3D } from './PieceFactory';

export function CombatGhosts(): JSX.Element {
  const ghosts = useSyncExternalStore(ghostRegistry.subscribe, ghostRegistry.getSnapshot, ghostRegistry.getSnapshot);

  return (
    <group name="combat-ghosts">
      {ghosts.map((ghost) => {
        const piece: BoardPiece = {
          square: ghost.square,
          type: ghost.type,
          color: ghost.color,
          faction: ghost.color === 'w' ? 'dawn' : 'ash',
        };
        return <Piece3D key={ghost.id} piece={piece} selected={false} ghostId={ghost.id} />;
      })}
    </group>
  );
}
