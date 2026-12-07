import type { WebGLRenderer } from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const TRANSCODER_PATH = '/basis/';
const WORKER_LIMIT = 2;

let transcodeLoader: KTX2Loader | null = null;
let ready = false;

export function prepareKtx2(gl: WebGLRenderer): void {
  if (ready) return;
  try {
    transcodeLoader ??= new KTX2Loader().setTranscoderPath(TRANSCODER_PATH).setWorkerLimit(WORKER_LIMIT);
    transcodeLoader.detectSupport(gl);
    ready = true;
  } catch {
    transcodeLoader = null;
    ready = false;
  }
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
