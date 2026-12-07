import type { WebGLRenderer } from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const TRANSCODER_PATH = '/basis/';
const WORKER_LIMIT = 2;

export const KTX2_WAIT_MS = 4000;

let transcodeLoader: KTX2Loader | null = null;
let ready = false;
let openGate: (() => void) | null = null;
const readyGate = new Promise<void>((resolve) => {
  openGate = resolve;
});

export function prepareKtx2(gl: WebGLRenderer): void {
  if (ready) return;
  try {
    transcodeLoader ??= new KTX2Loader().setTranscoderPath(TRANSCODER_PATH).setWorkerLimit(WORKER_LIMIT);
    transcodeLoader.detectSupport(gl);
    ready = true;
    openGate?.();
    openGate = null;
  } catch {
    transcodeLoader = null;
    ready = false;
  }
}

export function waitForKtx2(timeoutMs = KTX2_WAIT_MS): Promise<boolean> {
  if (ready) return Promise.resolve(true);
  return Promise.race([
    readyGate.then(() => true),
    new Promise<boolean>((resolve) => {
      setTimeout(() => resolve(ready), timeoutMs);
    }),
  ]);
}

interface Ktx2CapableLoader {
  setKTX2Loader?: (loader: unknown) => unknown;
}

export function attachKtx2(loader: GLTFLoader): void {
  if (!ready || !transcodeLoader) return;
  loader.setKTX2Loader(transcodeLoader);
}

export function extendWithKtx2(loader: unknown): void {
  if (!ready || !transcodeLoader) return;
  (loader as Ktx2CapableLoader).setKTX2Loader?.(transcodeLoader);
}

export function ktx2Ready(): boolean {
  return ready;
}
