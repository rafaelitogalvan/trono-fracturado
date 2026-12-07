import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BOARD_HALF_EXTENT } from '../boardLayout';
import { CAMERA_PRESETS, FRAME_FILL, FRAMING_MAX, FRAMING_MIN, PIECE_HEADROOM, framedDistance, framingScale } from '../cameraPresets';
import type { CameraPreset } from '../cameraPresets';

const ASPECTS = [0.5, 0.75, 1, 1.2, 1.6, 2, 2.4, 3.2];
const MODES = ['tactical', 'topdown', 'orbital'] as const;
const CORNERS: [number, number, number][] = [];
for (const x of [-BOARD_HALF_EXTENT, BOARD_HALF_EXTENT]) {
  for (const z of [-BOARD_HALF_EXTENT, BOARD_HALF_EXTENT]) {
    for (const y of [0, PIECE_HEADROOM]) CORNERS.push([x, y, z]);
  }
}

function framedCamera(preset: CameraPreset, aspect: number): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(preset.fov, aspect, 0.1, 120);
  const target = new THREE.Vector3(...preset.target);
  camera.position.set(...preset.position).sub(target).multiplyScalar(framingScale(preset, aspect)).add(target);
  camera.lookAt(target);
  camera.updateMatrixWorld(true);
  return camera;
}

describe('encuadre de cámara por relación de aspecto', () => {
  it('mantiene las 64 casillas dentro del plano en cualquier aspecto', () => {
    for (const mode of MODES) {
      for (const aspect of ASPECTS) {
        const camera = framedCamera(CAMERA_PRESETS[mode], aspect);
        for (const corner of CORNERS) {
          const ndc = new THREE.Vector3(...corner).project(camera);
          expect(Math.abs(ndc.x), `${mode} ${aspect} x`).toBeLessThanOrEqual(FRAME_FILL + 0.01);
          expect(Math.abs(ndc.y), `${mode} ${aspect} y`).toBeLessThanOrEqual(FRAME_FILL + 0.01);
          expect(ndc.z, `${mode} ${aspect} z`).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('retrocede la cámara cuanto más estrecho es el encuadre', () => {
    const preset = CAMERA_PRESETS.tactical;
    const wide = framingScale(preset, 2.4);
    const square = framingScale(preset, 1);
    const narrow = framingScale(preset, 0.5);
    expect(wide).toBeLessThanOrEqual(square);
    expect(square).toBeLessThanOrEqual(narrow);
    expect(wide).toBe(FRAMING_MIN);
    expect(narrow).toBeGreaterThan(square);
  });

  it('acota la distancia entre los límites de seguridad', () => {
    for (const mode of MODES) {
      for (const aspect of [...ASPECTS, 0.01, 9, Number.NaN]) {
        const scale = framingScale(CAMERA_PRESETS[mode], aspect);
        expect(scale).toBeGreaterThanOrEqual(FRAMING_MIN);
        expect(scale).toBeLessThanOrEqual(FRAMING_MAX);
        expect(Number.isFinite(framedDistance(CAMERA_PRESETS[mode], aspect))).toBe(true);
      }
    }
  });

  it('conserva la vista cenital perpendicular sobre el centro del tablero', () => {
    const camera = framedCamera(CAMERA_PRESETS.topdown, 2.2);
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    expect(Math.abs(forward.x)).toBeLessThan(0.01);
    expect(forward.y).toBeLessThan(-0.99);
    expect(camera.position.x).toBeCloseTo(0, 2);
  });
});
