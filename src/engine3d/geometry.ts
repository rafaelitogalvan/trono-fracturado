import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

import { TILE_HEIGHT, TILE_SIZE } from './boardLayout';

export { BOARD_HALF_EXTENT, BOARD_Y, PIECE_Y, SQUARE_STEP, TILE_HEIGHT, TILE_SIZE, squareToWorld } from './boardLayout';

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


function archShape(width = 0.22, height = 0.32): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const half = width / 2;
  shape.moveTo(-half, 0);
  shape.lineTo(half, 0);
  shape.lineTo(half, height - half);
  shape.absarc(0, height - half, half, 0, Math.PI, false);
  shape.lineTo(-half, 0);
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 2,
    curveSegments: 12,
  });
}

function horseHeadShape(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0.05, -0.42);
  shape.quadraticCurveTo(0.26, -0.38, 0.3, -0.14);
  shape.quadraticCurveTo(0.33, -0.02, 0.4, 0.06);
  shape.quadraticCurveTo(0.5, 0.12, 0.52, 0.2);
  shape.quadraticCurveTo(0.51, 0.28, 0.42, 0.3);
  shape.quadraticCurveTo(0.32, 0.32, 0.28, 0.36);
  shape.lineTo(0.24, 0.3);
  shape.quadraticCurveTo(0.2, 0.16, 0.16, 0.02);
  shape.quadraticCurveTo(0.12, -0.18, 0.06, -0.3);
  shape.lineTo(-0.04, -0.36);
  shape.quadraticCurveTo(-0.08, -0.4, 0.05, -0.42);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelSize: 0.03,
    bevelThickness: 0.03,
    bevelSegments: 3,
    curveSegments: 18,
  });
  geometry.center();
  geometry.rotateY(-Math.PI / 2);
  return geometry;
}

function crossShape(arm = 0.07, length = 0.26, thickness = 0.05): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-arm, -length / 2);
  shape.lineTo(arm, -length / 2);
  shape.lineTo(arm, -arm);
  shape.lineTo(length / 2, -arm);
  shape.lineTo(length / 2, arm);
  shape.lineTo(arm, arm);
  shape.lineTo(arm, length / 2);
  shape.lineTo(-arm, length / 2);
  shape.lineTo(-arm, arm);
  shape.lineTo(-length / 2, arm);
  shape.lineTo(-length / 2, -arm);
  shape.lineTo(-arm, -arm);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSize: 0.008,
    bevelThickness: 0.008,
    bevelSegments: 1,
    curveSegments: 6,
  });
  geometry.center();
  return geometry;
}

function bladeShape(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.035, -0.62);
  shape.lineTo(0.035, -0.62);
  shape.lineTo(0.045, 0.5);
  shape.lineTo(0, 0.72);
  shape.lineTo(-0.045, 0.5);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelSize: 0.008,
    bevelThickness: 0.008,
    bevelSegments: 1,
    curveSegments: 2,
  });
  geometry.center();
  return geometry;
}

function archCrown(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.05, 0);
  shape.quadraticCurveTo(-0.02, 0.22, 0, 0.26);
  shape.quadraticCurveTo(0.02, 0.22, 0.05, 0);
  shape.lineTo(-0.05, 0);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelSize: 0.006,
    bevelThickness: 0.006,
    bevelSegments: 1,
    curveSegments: 10,
  });
  return geometry;
}

function crownBand(radius = 0.2, height = 0.11): THREE.LatheGeometry {
  return lathe(
    [
      [0.001, 0],
      [radius * 0.92, 0],
      [radius, height * 0.35],
      [radius * 0.95, height],
      [radius * 0.62, height],
      [radius * 0.6, height * 0.5],
      [0.001, height * 0.5],
    ],
    64,
  );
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
  stauntonBase: lathe(
    [
      [0.001, 0],
      [0.46, 0],
      [0.5, 0.015],
      [0.5, 0.045],
      [0.47, 0.065],
      [0.4, 0.075],
      [0.36, 0.09],
      [0.33, 0.12],
      [0.3, 0.14],
      [0.26, 0.155],
      [0.001, 0.165],
    ],
    64,
  ),
  bead: lathe(
    [
      [0.001, 0],
      [0.27, 0],
      [0.3, 0.022],
      [0.27, 0.045],
      [0.22, 0.055],
      [0.001, 0.06],
    ],
    64,
  ),
  stem: lathe(
    [
      [0.001, 0],
      [0.2, 0],
      [0.17, 0.05],
      [0.13, 0.14],
      [0.12, 0.24],
      [0.15, 0.32],
      [0.19, 0.37],
      [0.001, 0.4],
    ],
    64,
  ),
  robe: lathe(
    [
      [0.001, 0],
      [0.34, 0],
      [0.3, 0.08],
      [0.26, 0.2],
      [0.21, 0.34],
      [0.17, 0.44],
      [0.15, 0.5],
      [0.001, 0.52],
    ],
    64,
  ),
  pawnHelm: lathe(
    [
      [0.001, 0],
      [0.22, 0],
      [0.235, 0.04],
      [0.225, 0.12],
      [0.19, 0.2],
      [0.12, 0.26],
      [0.05, 0.29],
      [0.001, 0.3],
    ],
    64,
  ),
  roundShield: lathe(
    [
      [0.001, 0],
      [0.26, 0],
      [0.26, 0.02],
      [0.22, 0.055],
      [0.13, 0.085],
      [0.05, 0.1],
      [0.001, 0.105],
    ],
    48,
  ),
  rookTower: lathe(
    [
      [0.001, 0],
      [0.35, 0],
      [0.36, 0.03],
      [0.33, 0.08],
      [0.32, 0.42],
      [0.34, 0.5],
      [0.37, 0.54],
      [0.37, 0.6],
      [0.3, 0.6],
      [0.3, 0.52],
      [0.001, 0.5],
    ],
    8,
  ),
  rookDoor: archShape(0.26, 0.34),
  knightHead: horseHeadShape(),
  knightMuzzle: lathe(
    [
      [0.001, 0],
      [0.13, 0],
      [0.12, 0.04],
      [0.09, 0.08],
      [0.001, 0.1],
    ],
    24,
  ),
  mitre: lathe(
    [
      [0.001, 0],
      [0.24, 0],
      [0.25, 0.05],
      [0.22, 0.16],
      [0.17, 0.3],
      [0.1, 0.42],
      [0.03, 0.48],
      [0.001, 0.5],
    ],
    4,
  ),
  crownBand: crownBand(0.21, 0.12),
  crownBandTall: crownBand(0.235, 0.16),
  crownArch: archCrown(),
  cross: crossShape(0.06, 0.24, 0.05),
  crossSmall: crossShape(0.04, 0.14, 0.035),
  blade: bladeShape(),
  swordGuard: new THREE.BoxGeometry(0.28, 0.035, 0.05),
  pyramid: new THREE.ConeGeometry(0.5, 1, 4),
  pyramidTall: new THREE.ConeGeometry(0.5, 1, 4),
  markerQuad: new THREE.PlaneGeometry(0.92, 0.92),
  markerRing: new THREE.RingGeometry(0.335, 0.365, 40),
  markerDot: new THREE.CircleGeometry(0.14, 24),
  markerPlate: new THREE.PlaneGeometry(0.86, 0.86),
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

export const PIECE_TOP: Record<'p' | 'n' | 'b' | 'r' | 'q' | 'k', number> = {
  p: 1.12,
  n: 1.34,
  b: 1.7,
  r: 1.2,
  q: 1.7,
  k: 1.9,
};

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
