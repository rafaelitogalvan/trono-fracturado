import type { PieceType } from '../../core/types';
import { PIECE_TYPES, modelPath } from './pieceModels';

export type ModelAvailability = Record<PieceType, boolean>;

export type ModelProbe = (url: string) => Promise<boolean>;

type Listener = () => void;

const EMPTY_AVAILABILITY: ModelAvailability = { p: false, n: false, b: false, r: false, q: false, k: false };

class ModelAvailabilityRegistry {
  private state: ModelAvailability = { ...EMPTY_AVAILABILITY };
  private listeners = new Set<Listener>();
  private probing: Promise<ModelAvailability> | null = null;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): ModelAvailability => this.state;

  isAvailable(type: PieceType): boolean {
    return this.state[type];
  }

  get probed(): boolean {
    return this.probing !== null;
  }

  setAvailability(type: PieceType, available: boolean): void {
    if (this.state[type] === available) return;
    this.state = { ...this.state, [type]: available };
    this.notify();
  }

  async probe(probe?: ModelProbe): Promise<ModelAvailability> {
    if (this.probing) return this.probing;
    const runner = probe ?? defaultProbe;
    this.probing = (async () => {
      const results = await Promise.all(
        PIECE_TYPES.map(async (type) => {
          try {
            return [type, await runner(modelPath(type))] as const;
          } catch {
            return [type, false] as const;
          }
        }),
      );
      const next: ModelAvailability = { ...EMPTY_AVAILABILITY };
      for (const [type, available] of results) next[type] = available;
      this.state = next;
      this.notify();
      return next;
    })();
    return this.probing;
  }

  reset(): void {
    this.state = { ...EMPTY_AVAILABILITY };
    this.probing = null;
    this.notify();
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }
}

const GLB_MAGIC = [0x67, 0x6c, 0x54, 0x46];

export function isGlbPayload(bytes: Uint8Array): boolean {
  if (bytes.length < GLB_MAGIC.length) return false;
  return GLB_MAGIC.every((value, index) => bytes[index] === value);
}

async function defaultProbe(url: string): Promise<boolean> {
  if (typeof fetch !== 'function' || typeof window === 'undefined') return false;
  try {
    const response = await fetch(url, {
      headers: { Range: 'bytes=0-11' },
      cache: 'no-store',
    });
    if (!response.ok) return false;
    const payload = await response.arrayBuffer();
    return isGlbPayload(new Uint8Array(payload).slice(0, 12));
  } catch {
    return false;
  }
}

export const modelAvailability = new ModelAvailabilityRegistry();

export function probePieceModels(probe?: ModelProbe): Promise<ModelAvailability> {
  return modelAvailability.probe(probe);
}
