import type { AnimationClip, Group } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { PieceType } from '../../core/types';
import { PIECE_TYPES, modelPath } from './pieceModels';
import { attachKtx2, waitForKtx2 } from './ktx2Support';
import { modelAvailability } from './modelRegistry';

export interface ModelPreloadState {
  progress: number;
  ready: boolean;
  loaded: number;
  total: number;
  failed: PieceType[];
}

export interface PreloadedModel {
  scene: Group;
  animations: AnimationClip[];
}

export interface ModelLoaderLike {
  loadAsync(url: string, onProgress?: (event: ProgressEvent<EventTarget>) => void): Promise<GLTF>;
}

const INITIAL_STATE: ModelPreloadState = Object.freeze({
  progress: 0,
  ready: false,
  loaded: 0,
  total: PIECE_TYPES.length,
  failed: [],
});

type Listener = () => void;

class ModelPreloadRegistry {
  private state: ModelPreloadState = INITIAL_STATE;
  private cache = new Map<PieceType, PreloadedModel>();
  private listeners = new Set<Listener>();
  private flight: Promise<ModelPreloadState> | null = null;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): ModelPreloadState => this.state;

  model(type: PieceType): PreloadedModel | null {
    return this.cache.get(type) ?? null;
  }

  get settled(): boolean {
    return this.state.ready;
  }

  start(loader?: ModelLoaderLike): Promise<ModelPreloadState> {
    if (this.state.ready) return Promise.resolve(this.state);
    if (this.flight) return this.flight;
    this.flight = this.run(loader ?? createPieceLoader(), loader === undefined).then((state) => {
      this.flight = null;
      return state;
    });
    return this.flight;
  }

  private async run(loader: ModelLoaderLike, awaitKtx2: boolean): Promise<ModelPreloadState> {
    const fractions = new Map<PieceType, number>();
    const failed: PieceType[] = [];
    let loaded = 0;

    const publish = (): void => {
      let sum = 0;
      for (const type of PIECE_TYPES) sum += fractions.get(type) ?? 0;
      this.state = {
        progress: Math.min(1, sum / PIECE_TYPES.length),
        ready: false,
        loaded,
        total: PIECE_TYPES.length,
        failed: [...failed],
      };
      this.notify();
    };

    publish();

    if (awaitKtx2) await waitForKtx2();

    await Promise.all(
      PIECE_TYPES.map(async (type) => {
        try {
          const gltf = await loader.loadAsync(modelPath(type), (event) => {
            const total = event.total > 0 ? event.total : 0;
            const fraction = total > 0 ? Math.min(1, event.loaded / total) : 0.4;
            fractions.set(type, Math.max(fractions.get(type) ?? 0, fraction));
            publish();
          });
          fractions.set(type, 1);
          loaded += 1;
          this.cache.set(type, { scene: gltf.scene, animations: gltf.animations });
          modelAvailability.markPresent(type);
        } catch (error) {
          fractions.set(type, 1);
          failed.push(type);
          if (/40[34]/.test(String(error))) modelAvailability.markAbsent(type);
        }
        publish();
      }),
    );

    this.state = {
      progress: 1,
      ready: true,
      loaded,
      total: PIECE_TYPES.length,
      failed: [...failed],
    };
    this.notify();
    return this.state;
  }

  reset(): void {
    this.state = INITIAL_STATE;
    this.cache.clear();
    this.flight = null;
    this.notify();
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }
}

function createPieceLoader(): GLTFLoader {
  const loader = new GLTFLoader();
  attachKtx2(loader);
  return loader;
}

export const modelPreload = new ModelPreloadRegistry();

export function preloadBattleModels(loader?: ModelLoaderLike): Promise<ModelPreloadState> {
  return modelPreload.start(loader);
}

export function preloadedModel(type: PieceType): PreloadedModel | null {
  return modelPreload.model(type);
}

export const INITIAL_PRELOAD_STATE = INITIAL_STATE;
