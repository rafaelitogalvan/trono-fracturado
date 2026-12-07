import type { PieceType } from '../../core/types';
import { PIECE_TYPES, modelPath } from './pieceModels';

export type ModelStatus = 'unknown' | 'present' | 'absent';

export type ModelAvailability = Record<PieceType, boolean>;

export type ModelProbe = (url: string) => Promise<boolean | 'unknown'>;

type Listener = () => void;

const EMPTY_STATUS: Record<PieceType, ModelStatus> = {
  p: 'unknown',
  n: 'unknown',
  b: 'unknown',
  r: 'unknown',
  q: 'unknown',
  k: 'unknown',
};

class ModelAvailabilityRegistry {
  private state: Record<PieceType, ModelStatus> = { ...EMPTY_STATUS };
  private listeners = new Set<Listener>();
  private probing: Promise<ModelAvailability> | null = null;
  private done = false;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): Record<PieceType, ModelStatus> => this.state;

  statusOf(type: PieceType): ModelStatus {
    return this.state[type];
  }

  isAvailable(type: PieceType): boolean {
    return this.state[type] === 'present';
  }

  isMissing(type: PieceType): boolean {
    return this.state[type] === 'absent';
  }

  isLoadable(type: PieceType): boolean {
    return this.state[type] !== 'absent';
  }

  get probed(): boolean {
    return this.probing !== null;
  }

  get probeDone(): boolean {
    return this.done;
  }

  private setStatus(type: PieceType, status: ModelStatus): boolean {
    if (this.state[type] === status) return false;
    this.state = { ...this.state, [type]: status };
    this.notify();
    return true;
  }

  setAvailability(type: PieceType, available: boolean): void {
    this.setStatus(type, available ? 'present' : 'absent');
  }

  markPresent(type: PieceType): void {
    this.setStatus(type, 'present');
  }

  markAbsent(type: PieceType): void {
    this.setStatus(type, 'absent');
  }

  async probe(probe?: ModelProbe): Promise<ModelAvailability> {
    if (this.probing) return this.probing;
    const runner = probe ?? defaultProbe;
    this.probing = (async () => {
      const results = await Promise.all(
        PIECE_TYPES.map(async (type) => {
          try {
            return [type, normalizeProbeResult(await runner(modelPath(type)))] as const;
          } catch {
            return [type, 'unknown'] as const;
          }
        }),
      );
      const next: Record<PieceType, ModelStatus> = { ...EMPTY_STATUS };
      for (const [type, status] of results) next[type] = status;
      this.state = next;
      this.done = true;
      this.notify();
      const availability = {} as ModelAvailability;
      for (const type of PIECE_TYPES) availability[type] = next[type] === 'present';
      return availability;
    })();
    return this.probing;
  }

  reset(): void {
    this.state = { ...EMPTY_STATUS };
    this.probing = null;
    this.done = false;
    this.notify();
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }
}

function normalizeProbeResult(value: boolean | 'unknown'): ModelStatus {
  if (value === true) return 'present';
  if (value === 'unknown') return 'unknown';
  return 'absent';
}

const GLB_MAGIC = [0x67, 0x6c, 0x54, 0x46];

export function isGlbPayload(bytes: Uint8Array): boolean {
  if (bytes.length < GLB_MAGIC.length) return false;
  return GLB_MAGIC.every((value, index) => bytes[index] === value);
}

const PROBE_TIMEOUT_MS = 2500;

function probeSignal(): AbortSignal | undefined {
  if (typeof AbortSignal === 'undefined' || typeof AbortSignal.timeout !== 'function') return undefined;
  return AbortSignal.timeout(PROBE_TIMEOUT_MS);
}

async function defaultProbe(url: string): Promise<boolean | 'unknown'> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return false;
  try {
    const response = await fetch(url, { headers: { Range: 'bytes=0-11' }, signal: probeSignal() });
    if (response.status === 404) return false;
    if (!response.ok) return 'unknown';
    const payload = await response.arrayBuffer();
    return isGlbPayload(new Uint8Array(payload).slice(0, 12)) ? true : 'unknown';
  } catch {
    return 'unknown';
  }
}

export const modelAvailability = new ModelAvailabilityRegistry();

export function probePieceModels(probe?: ModelProbe): Promise<ModelAvailability> {
  return modelAvailability.probe(probe);
}
