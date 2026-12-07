import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { PieceType } from '../../core/types';
import { PIECE_TYPES, modelPath } from '../models/pieceModels';
import { modelAvailability } from '../models/modelRegistry';
import { modelPreload, preloadBattleModels } from '../models/modelPreload';
import type { ModelLoaderLike, ModelPreloadState } from '../models/modelPreload';

function fakeGltf(): { scene: THREE.Group; animations: THREE.AnimationClip[] } {
  const scene = new THREE.Group();
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()));
  return { scene, animations: [new THREE.AnimationClip('idle', 1, [])] };
}

function makeLoader(options: { fail?: PieceType; calls?: string[] } = {}): ModelLoaderLike {
  return {
    loadAsync: async (url, onProgress) => {
      options.calls?.push(url);
      if (options.fail && url === modelPath(options.fail)) throw new Error('fetch responded with 404');
      onProgress?.({ loaded: 50, total: 100 } as ProgressEvent);
      onProgress?.({ loaded: 100, total: 100 } as ProgressEvent);
      return fakeGltf() as never;
    },
  };
}

beforeEach(() => {
  modelPreload.reset();
  modelAvailability.reset();
});

afterEach(() => {
  modelPreload.reset();
  modelAvailability.reset();
});

describe('engine3d · precarga de los seis modelos', () => {
  it('arranca silencioso y sin modelos en memoria', () => {
    const state = modelPreload.getSnapshot();
    expect(state.ready).toBe(false);
    expect(state.loaded).toBe(0);
    expect(state.total).toBe(PIECE_TYPES.length);
    expect(modelPreload.model('p')).toBeNull();
  });

  it('carga los seis archivos y deja el tablero listo', async () => {
    const calls: string[] = [];
    const state = await preloadBattleModels(makeLoader({ calls }));
    expect(calls).toHaveLength(6);
    expect(calls.sort()).toEqual(PIECE_TYPES.map((type) => modelPath(type)).sort());
    expect(state.ready).toBe(true);
    expect(state.progress).toBe(1);
    expect(state.loaded).toBe(6);
    expect(state.failed).toEqual([]);
    for (const type of PIECE_TYPES) {
      expect(modelPreload.model(type)).not.toBeNull();
      expect(modelAvailability.statusOf(type)).toBe('present');
    }
  });

  it('publica el progreso de forma monótona hasta completarse', async () => {
    const progress: number[] = [];
    const unsubscribe = modelPreload.subscribe(() => {
      progress.push(modelPreload.getSnapshot().progress);
    });
    await preloadBattleModels(makeLoader());
    unsubscribe();
    expect(progress.length).toBeGreaterThan(2);
    for (let index = 1; index < progress.length; index += 1) {
      expect(progress[index]).toBeGreaterThanOrEqual(progress[index - 1]);
    }
    expect(progress[progress.length - 1]).toBe(1);
    expect(modelPreload.getSnapshot().ready).toBe(true);
  });

  it('reutiliza la carga en vuelo sin duplicar peticiones', async () => {
    const calls: string[] = [];
    const loader = makeLoader({ calls });
    const [first, second] = await Promise.all([
      preloadBattleModels(loader),
      preloadBattleModels(loader),
    ]);
    expect(first).toBe(second);
    expect(calls).toHaveLength(6);
    await preloadBattleModels(loader);
    expect(calls).toHaveLength(6);
  });

  it('marca ausente el modelo que responde 404 y revela el tablero igualmente', async () => {
    const state = await preloadBattleModels(makeLoader({ fail: 'r' }));
    expect(state.ready).toBe(true);
    expect(state.failed).toEqual(['r']);
    expect(modelAvailability.statusOf('r')).toBe('absent');
    expect(modelPreload.model('r')).toBeNull();
    expect(modelAvailability.statusOf('p')).toBe('present');
  });

  it('olvida todo al reiniciarse', async () => {
    await preloadBattleModels(makeLoader());
    expect(modelPreload.getSnapshot().ready).toBe(true);
    modelPreload.reset();
    const state: ModelPreloadState = modelPreload.getSnapshot();
    expect(state.ready).toBe(false);
    expect(modelPreload.model('q')).toBeNull();
  });
});
