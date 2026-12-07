import { useSyncExternalStore } from 'react';
import { useGLTF } from '@react-three/drei';
import type { PieceType } from '../../core/types';
import { modelAvailability } from './modelRegistry';
import { PIECE_TYPES, modelPath } from './pieceModels';

export function useModelAvailable(type: PieceType): boolean {
  return useSyncExternalStore(
    modelAvailability.subscribe,
    () => modelAvailability.isAvailable(type),
    () => false,
  );
}

export function preloadPieceModels(): void {
  for (const type of PIECE_TYPES) {
    if (modelAvailability.isAvailable(type)) useGLTF.preload(modelPath(type));
  }
}
