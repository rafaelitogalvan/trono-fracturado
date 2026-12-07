import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { BoardSquare } from '../core/types';

export const SQUARE_STEP = 1.06;
export const TILE_SIZE = 0.96;
export const TILE_HEIGHT = 0.16;
export const BOARD_HALF_EXTENT = 4 * SQUARE_STEP;
export const BOARD_Y = 0;

const FILE_BASE = 'abcdefgh';

export function squareToWorld(square: BoardSquare): { x: number; z: number } {
  const file = FILE_BASE.indexOf(square[0]);
  const rank = Number.parseInt(square[1], 10) - 1;
  return {
    x: (file - 3.5) * SQUARE_STEP,
    z: (3.5 - rank) * SQUARE_STEP,
  };
}

function lathe(points: [number, number][], segments = 32): THREE.LatheGeometry {
  return new THREE.LatheGeometry(
    points.map(([radius, height]) => new THREE.Vector2(Math.max(radius, 0.0001), height)),
    segments,
  );
}

function tearShield(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.5);
  shape.bezierCurveTo(0.26, 0.42, 0.3, 0.16, 0.22, -0.06);
  shape.quadraticCurveTo(0.16, -0.34, 0, -0.5);
  shape.quadraticCurveTo(-0.16, -0.34, -0.22, -0.06);
  shape.bezierCurveTo(-0.3, 0.16, -0.26, 0.42, 0, 0.5);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelSize: 0.03,
    bevelThickness: 0.03,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geometry.center();
  return geometry;
}

function capeShape(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.34, 0.5);
  shape.quadraticCurveTo(0, 0.62, 0.34, 0.5);
  shape.quadraticCurveTo(0.5, -0.1, 0.36, -0.62);
  shape.quadraticCurveTo(0, -0.5, -0.36, -0.62);
  shape.quadraticCurveTo(-0.5, -0.1, -0.34, 0.5);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    bevelSegments: 1,
    curveSegments: 8,
  });
  geometry.center();
  return geometry;
}

function crownShape(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const spikes = 5;
  shape.moveTo(0.34, 0);
  for (let spike = 0; spike < spikes; spike += 1) {
    const startAngle = (spike / spikes) * Math.PI * 2;
    const endAngle = ((spike + 0.5) / spikes) * Math.PI * 2;
    shape.lineTo(Math.cos(startAngle) * 0.34, Math.sin(startAngle) * 0.34);
    shape.lineTo(Math.cos(endAngle) * 0.56, Math.sin(endAngle) * 0.56);
  }
  shape.lineTo(Math.cos(Math.PI * 2) * 0.34, Math.sin(Math.PI * 2) * 0.34);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelSize: 0.015,
    bevelThickness: 0.015,
    bevelSegments: 1,
    curveSegments: 2,
  });
  geometry.center();
  return geometry;
}

export const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  roundedTile: new RoundedBoxGeometry(TILE_SIZE, TILE_HEIGHT, TILE_SIZE, 3, 0.045),
  sphere: new THREE.SphereGeometry(0.5, 20, 14),
  sphereDetail: new THREE.SphereGeometry(0.5, 28, 20),
  capsule: new THREE.CapsuleGeometry(0.5, 1, 6, 12),
  cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 20),
  cylinderSlim: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
  cylinderTaper: new THREE.CylinderGeometry(0.34, 0.5, 1, 20),
  cylinderTaperStrong: new THREE.CylinderGeometry(0.18, 0.5, 1, 18),
  cone: new THREE.ConeGeometry(0.5, 1, 20),
  coneFaceted: new THREE.ConeGeometry(0.5, 1, 6),
  torus: new THREE.TorusGeometry(0.5, 0.1, 10, 28),
  torusThin: new THREE.TorusGeometry(0.5, 0.045, 8, 32),
  octahedron: new THREE.OctahedronGeometry(0.5, 0),
  dodecahedron: new THREE.DodecahedronGeometry(0.5, 0),
  plinth: lathe([
    [0.001, 0],
    [0.52, 0],
    [0.55, 0.04],
    [0.5, 0.09],
    [0.36, 0.13],
    [0.32, 0.2],
    [0.26, 0.26],
    [0.001, 0.28],
  ]),
  columnBase: lathe([
    [0.001, 0],
    [0.46, 0],
    [0.5, 0.05],
    [0.42, 0.11],
    [0.3, 0.16],
    [0.001, 0.18],
  ]),
  shield: tearShield(),
  cape: capeShape(),
  crown: crownShape(),
  ring: new THREE.RingGeometry(0.3, 0.42, 48),
  ringLarge: new THREE.RingGeometry(0.36, 0.47, 56),
  arc: new THREE.RingGeometry(0.3, 0.36, 32, 1, 0, Math.PI * 1.55),
} as const;

export type GeometryKey = keyof typeof GEO;

export function pieceScale(type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k'): number {
  switch (type) {
    case 'p':
      return 0.82;
    case 'n':
      return 0.9;
    case 'b':
      return 0.92;
    case 'r':
      return 0.94;
    case 'q':
      return 1.02;
    case 'k':
      return 1.08;
    default:
      return 1;
  }
}

export function pieceHeight(type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k'): number {
  switch (type) {
    case 'p':
      return 0.86;
    case 'n':
      return 1.02;
    case 'b':
      return 1.14;
    case 'r':
      return 1.08;
    case 'q':
      return 1.26;
    case 'k':
      return 1.34;
    default:
      return 1;
  }
}
