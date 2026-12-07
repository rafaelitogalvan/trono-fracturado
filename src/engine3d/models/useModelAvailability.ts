import { useSyncExternalStore } from 'react';
import { useGLTF } from '@react-three/drei';
import type { PieceType } from '../../core/types';
import { modelAvailability } from './modelRegistry';
import type { ModelStatus } from './modelRegistry';
import { PIECE_TYPES, modelPath } from './pieceModels';

export function useModelStatus(type: PieceType): ModelStatus {
  return useSyncExternalStore(
    modelAvailability.subscribe,
    () => modelAvailability.statusOf(type),
    () => 'unknown' as const,
  );
}

export function useProbeDone(): boolean {
  return useSyncExternalStore(
    modelAvailability.subscribe,
    () => modelAvailability.probeDone,
    () => true,
  );
}

export function preloadPieceModels(): void {
  for (const type of PIECE_TYPES) {
    if (modelAvailability.isAvailable(type)) useGLTF.preload(modelPath(type));
  }
}
