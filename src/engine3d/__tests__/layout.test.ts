import { describe, expect, it } from 'vitest';
import { allSquares } from '../../core/constants';
import { BOARD_HALF_EXTENT, SQUARE_STEP, pieceScale, squareToWorld } from '../geometry';
import { CAMERA_PRESETS } from '../cameraPresets';
import { RIG_NODE_LIST, RIG_NODES } from '../rig';

describe('engine3d · disposición del diorama', () => {
  it('mapea cada casilla a una posición única del plano XZ', () => {
    const seen = new Set<string>();
    for (const square of allSquares()) {
      const { x, z } = squareToWorld(square);
      const key = `${x.toFixed(3)}|${z.toFixed(3)}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
    expect(seen.size).toBe(64);
  });

  it('sitúa a1 en el vértice cercano a la cámara y h8 en el opuesto', () => {
    const a1 = squareToWorld('a1');
    const h8 = squareToWorld('h8');
    expect(a1.x).toBeCloseTo(-3.5 * SQUARE_STEP);
    expect(a1.z).toBeCloseTo(3.5 * SQUARE_STEP);
    expect(h8.x).toBeCloseTo(3.5 * SQUARE_STEP);
    expect(h8.z).toBeCloseTo(-3.5 * SQUARE_STEP);
  });

  it('mantiene el tablero dentro del marco arquitectónico', () => {
    const corner = squareToWorld('h1');
    expect(Math.abs(corner.x) + SQUARE_STEP / 2).toBeLessThan(BOARD_HALF_EXTENT + 1);
    const edge = squareToWorld('a8');
    expect(Math.abs(edge.z)).toBeLessThan(BOARD_HALF_EXTENT);
  });

  it('asimila el eje de las columnas de forma simétrica', () => {
    const a4 = squareToWorld('a4');
    const h4 = squareToWorld('h4');
    expect(a4.z).toBeCloseTo(h4.z);
    expect(a4.x).toBeCloseTo(-h4.x);
  });

  it('escala las piezas según su jerarquía marcial', () => {
    const order = (['p', 'n', 'b', 'r', 'q', 'k'] as const).map((type) => pieceScale(type));
    for (let index = 1; index < order.length; index += 1) {
      expect(order[index]).toBeGreaterThanOrEqual(order[index - 1]);
    }
    expect(pieceScale('k')).toBeGreaterThan(pieceScale('p'));
  });

  it('define tres presets de cámara distintos y plausibles', () => {
    const modes = Object.keys(CAMERA_PRESETS) as (keyof typeof CAMERA_PRESETS)[];
    expect(modes).toHaveLength(3);
    for (const mode of modes) {
      const preset = CAMERA_PRESETS[mode];
      expect(preset.position[1]).toBeGreaterThan(0);
      expect(preset.fov).toBeGreaterThan(20);
      expect(preset.fov).toBeLessThan(70);
    }
    expect(CAMERA_PRESETS.topdown.position[0]).toBeCloseTo(0, 1);
    expect(CAMERA_PRESETS.tactical.position[2]).toBeGreaterThan(4);
    expect(CAMERA_PRESETS.orbital.position[0]).toBeGreaterThan(2);
  });

  it('expone un rig completo y sin duplicados para el CombatDirector', () => {
    expect(new Set(RIG_NODE_LIST).size).toBe(RIG_NODE_LIST.length);
    for (const node of ['root', 'base', 'torso', 'head', 'rightArm', 'leftArm', 'weapon']) {
      expect(RIG_NODE_LIST).toContain(node);
    }
    expect(RIG_NODES.cape).toBe('cape');
    expect(RIG_NODES.shield).toBe('shield');
  });
});
