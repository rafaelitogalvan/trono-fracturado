import { BOARD_HALF_EXTENT } from './boardLayout';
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

export const PIECE_HEADROOM = 1.5;
export const FRAME_FILL = 0.94;
export const FRAMING_MIN = 1;
export const FRAMING_MAX = 3.2;

const HALF = BOARD_HALF_EXTENT * 1.02;

const BOARD_CORNERS: [number, number, number][] = [];
for (const x of [-HALF, HALF]) {
  for (const z of [-HALF, HALF]) {
    for (const y of [0, PIECE_HEADROOM]) BOARD_CORNERS.push([x, y, z]);
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function framingScale(preset: CameraPreset, aspect: number): number {
  const safeAspect = clamp(Number.isFinite(aspect) ? aspect : 1.6, 0.4, 3.6);
  const [px, py, pz] = preset.position;
  const [tx, ty, tz] = preset.target;
  const ox = px - tx;
  const oy = py - ty;
  const oz = pz - tz;
  const distance = Math.hypot(ox, oy, oz);
  if (distance < 1e-4) return FRAMING_MIN;
  const fx = -ox / distance;
  const fy = -oy / distance;
  const fz = -oz / distance;
  const rxRaw = -fz;
  const rzRaw = fx;
  const rLength = Math.hypot(rxRaw, rzRaw) || 1;
  const rx = rxRaw / rLength;
  const rz = rzRaw / rLength;
  const upX = -rz * fy;
  const upY = rz * fx - rx * fz;
  const upZ = rx * fy;
  const tanV = Math.tan((preset.fov * Math.PI) / 360);
  const tanH = tanV * safeAspect;
  const limitV = FRAME_FILL * tanV;
  const limitH = FRAME_FILL * tanH;
  let scale = FRAMING_MIN;
  for (const [cx, cy, cz] of BOARD_CORNERS) {
    const wx = cx - tx;
    const wy = cy - ty;
    const wz = cz - tz;
    const forward = wx * fx + wy * fy + wz * fz;
    const lateral = Math.abs(wx * rx + wz * rz);
    const vertical = Math.abs(wx * upX + wy * upY + wz * upZ);
    const needH = lateral / limitH;
    const needV = vertical / limitV;
    const needed = Math.max(needH, needV) - forward;
    scale = Math.max(scale, needed / distance);
  }
  return clamp(scale, FRAMING_MIN, FRAMING_MAX);
}

export function framedDistance(preset: CameraPreset, aspect: number): number {
  const distance = Math.hypot(
    preset.position[0] - preset.target[0],
    preset.position[1] - preset.target[1],
    preset.position[2] - preset.target[2],
  );
  return distance * framingScale(preset, aspect);
}
