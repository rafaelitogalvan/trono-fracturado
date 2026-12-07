import { useSyncExternalStore } from 'react';

import type { PieceType } from '../../core/types';
import { modelAvailability } from './modelRegistry';
import type { ModelStatus } from './modelRegistry';
import { modelPreload } from './modelPreload';
import type { ModelPreloadState, PreloadedModel } from './modelPreload';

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

export function useModelPreloadState(): ModelPreloadState {
  return useSyncExternalStore(
    modelPreload.subscribe,
    modelPreload.getSnapshot,
    modelPreload.getSnapshot,
  );
}

export function usePreloadedModel(type: PieceType): PreloadedModel | null {
  const gltf = useSyncExternalStore(
    modelPreload.subscribe,
    () => modelPreload.model(type),
    () => null,
  );
  return gltf;
}
