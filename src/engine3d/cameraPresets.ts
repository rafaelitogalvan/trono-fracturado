import type { CameraMode } from '../core/types';

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export const CAMERA_PRESETS: Record<CameraMode, CameraPreset> = {
  tactical: { position: [0, 6.6, 8.4], target: [0, 0.15, 0.35], fov: 42 },
  topdown: { position: [0, 14.2, 0.02], target: [0, 0, 0], fov: 38 },
  orbital: { position: [5.6, 5.4, 7.4], target: [0, 0.1, 0.2], fov: 44 },
};
