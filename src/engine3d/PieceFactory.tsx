import { useEffect, useMemo, useRef } from 'react';
import type { JSX } from 'react';
import * as THREE from 'three';
import type { BoardPiece, PieceType } from '../core/types';
import { combatDirector, createPieceHandle } from '../animation/CombatDirector';
import { resolveMountSquare } from '../animation/mountResolver';
import { PIECE_Y, GEO, pieceScale, squareToWorld } from './geometry';
import { materialsForColor } from './materials';
import type { FactionMaterials } from './materials';
import { RIG_NODES } from './rig';

type Vec3 = [number, number, number];

interface PartProps {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
  receiveShadow?: boolean;
}

function Part({ geometry, material, position, rotation, scale, receiveShadow }: PartProps): JSX.Element {
  return (
    <mesh
      geometry={geometry}
      material={material}
      position={position}
      rotation={rotation}
      scale={scale}
      castShadow
      receiveShadow={receiveShadow}
    />
  );
}

interface RigProps {
  materials: FactionMaterials;
}

function RuneCollar({ materials, radius = 0.34, y = 0.24 }: RigProps & { radius?: number; y?: number }): JSX.Element {
  return (
    <Part
      geometry={GEO.torusThin}
      material={materials.rune}
      position={[0, y, 0]}
      rotation={[Math.PI / 2, 0, 0]}
      scale={[radius * 2, radius * 2, radius * 2]}
    />
  );
}

function Pawn({ materials }: RigProps): JSX.Element {
  return (
    <group name={RIG_NODES.root}>
      <group name={RIG_NODES.base}>
        <Part geometry={GEO.plinth} material={materials.steelDark} scale={[0.94, 1, 0.94]} receiveShadow />
        <RuneCollar materials={materials} radius={0.3} y={0.22} />
      </group>
      <group name={RIG_NODES.torso} position={[0, 0.26, 0]}>
        <Part geometry={GEO.cylinderTaper} material={materials.cloth} position={[0, 0.2, 0]} scale={[0.4, 0.4, 0.4]} />
        <Part geometry={GEO.torus} material={materials.leather} position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.36, 0.36, 0.12]} />
        <Part geometry={GEO.sphere} material={materials.steel} position={[0.17, 0.34, 0]} scale={[0.2, 0.16, 0.2]} />
        <Part geometry={GEO.sphere} material={materials.steel} position={[-0.17, 0.34, 0]} scale={[0.2, 0.16, 0.2]} />
      </group>
      <group name={RIG_NODES.head} position={[0, 0.66, 0]}>
        <Part geometry={GEO.sphere} material={materials.steel} scale={[0.24, 0.24, 0.24]} />
        <Part geometry={GEO.coneFaceted} material={materials.steelDark} position={[0, 0.12, -0.01]} scale={[0.22, 0.18, 0.22]} />
        <Part geometry={GEO.box} material={materials.rune} position={[0, -0.01, 0.115]} scale={[0.1, 0.022, 0.02]} />
      </group>
      <group name={RIG_NODES.rightArm} position={[0.19, 0.6, 0]} rotation={[0.25, 0, -0.2]}>
        <Part geometry={GEO.capsule} material={materials.cloth} position={[0, -0.06, 0]} scale={[0.11, 0.1, 0.11]} />
        <group name={RIG_NODES.weapon} position={[0.01, -0.18, 0.06]} rotation={[0.5, 0, 0]}>
          <Part geometry={GEO.box} material={materials.leather} scale={[0.035, 0.13, 0.035]} />
          <Part geometry={GEO.box} material={materials.steel} position={[0, 0.16, 0]} scale={[0.05, 0.34, 0.018]} />
          <Part geometry={GEO.box} material={materials.gold} position={[0, 0.0, 0]} scale={[0.16, 0.03, 0.04]} />
        </group>
      </group>
      <group name={RIG_NODES.leftArm} position={[-0.2, 0.58, 0.02]} rotation={[0.1, 0, 0.25]}>
        <Part geometry={GEO.capsule} material={materials.cloth} position={[0, -0.05, 0]} scale={[0.1, 0.09, 0.1]} />
        <group name={RIG_NODES.shield} position={[-0.02, -0.16, 0.06]} rotation={[0, 0.15, 0.12]}>
          <Part geometry={GEO.shield} material={materials.steelDark} scale={[0.42, 0.42, 0.42]} />
          <Part geometry={GEO.torusThin} material={materials.gold} scale={[0.12, 0.12, 0.12]} position={[0, 0, 0.045]} />
        </group>
      </group>
    </group>
  );
}

function Rook({ materials }: RigProps): JSX.Element {
  return (
    <group name={RIG_NODES.root}>
      <group name={RIG_NODES.base}>
        <Part geometry={GEO.columnBase} material={materials.steelDark} scale={[0.98, 1.1, 0.98]} receiveShadow />
        <Part geometry={GEO.torusThin} material={materials.rune} position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.8, 0.8, 0.8]} />
      </group>
      <group name={RIG_NODES.torso} position={[0, 0.18, 0]}>
        <Part geometry={GEO.box} material={materials.steel} position={[0, 0.34, 0]} scale={[0.62, 0.46, 0.5]} />
        <Part geometry={GEO.box} material={materials.steelDark} position={[0, 0.34, 0.2]} scale={[0.5, 0.34, 0.16]} />
        <Part geometry={GEO.box} material={materials.steelDark} position={[0, 0.34, -0.2]} scale={[0.5, 0.34, 0.16]} />
        <Part geometry={GEO.torus} material={materials.gold} position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.56, 0.56, 0.16]} />
        <Part geometry={GEO.box} material={materials.steel} position={[0.34, 0.5, 0]} scale={[0.16, 0.14, 0.42]} />
        <Part geometry={GEO.box} material={materials.steel} position={[-0.34, 0.5, 0]} scale={[0.16, 0.14, 0.42]} />
        <Part geometry={GEO.box} material={materials.rune} position={[0, 0.42, 0.27]} scale={[0.22, 0.03, 0.02]} />
      </group>
      <group name={RIG_NODES.head} position={[0, 0.72, 0]}>
        <Part geometry={GEO.box} material={materials.steelDark} scale={[0.34, 0.2, 0.34]} />
        <Part geometry={GEO.box} material={materials.gold} position={[0, 0.12, 0]} scale={[0.4, 0.05, 0.4]} />
        {[-1, 0, 1].map((slot) => (
          <Part
            key={slot}
            geometry={GEO.box}
            material={materials.steel}
            position={[slot * 0.13, 0.19, 0]}
            scale={[0.08, 0.12, 0.3]}
          />
        ))}
        <Part geometry={GEO.box} material={materials.rune} position={[0, 0, 0.175]} scale={[0.2, 0.05, 0.02]} />
      </group>
      <group name={RIG_NODES.rightArm} position={[0.36, 0.5, 0.06]} rotation={[0, 0, -0.08]}>
        <Part geometry={GEO.cylinder} material={materials.steelDark} position={[0.08, 0.02, 0.12]} rotation={[Math.PI / 2, 0, 0]} scale={[0.14, 0.42, 0.14]} />
        <group name={RIG_NODES.weapon} position={[0.08, 0.02, 0.34]}>
          <Part geometry={GEO.cylinder} material={materials.iron} rotation={[Math.PI / 2, 0, 0]} scale={[0.17, 0.18, 0.17]} />
          <Part geometry={GEO.torusThin} material={materials.gold} position={[0, 0, 0.09]} rotation={[0, 0, 0]} scale={[0.3, 0.3, 0.3]} />
        </group>
      </group>
      <group name={RIG_NODES.leftArm} position={[-0.36, 0.5, 0.06]} rotation={[0, 0, 0.08]}>
        <Part geometry={GEO.cylinder} material={materials.steelDark} position={[-0.08, 0.02, 0.12]} rotation={[Math.PI / 2, 0, 0]} scale={[0.14, 0.42, 0.14]} />
        <group name={RIG_NODES.shield} position={[-0.08, 0.02, 0.34]}>
          <Part geometry={GEO.cylinder} material={materials.iron} rotation={[Math.PI / 2, 0, 0]} scale={[0.17, 0.18, 0.17]} />
          <Part geometry={GEO.torusThin} material={materials.gold} position={[0, 0, 0.09]} scale={[0.3, 0.3, 0.3]} />
        </group>
      </group>
    </group>
  );
}

function Knight({ materials }: RigProps): JSX.Element {
  return (
    <group name={RIG_NODES.root}>
      <group name={RIG_NODES.base}>
        <Part geometry={GEO.plinth} material={materials.steelDark} scale={[1, 0.9, 1]} receiveShadow />
      </group>
      <group name={RIG_NODES.torso} position={[0, 0.22, 0]}>
        <Part geometry={GEO.capsule} material={materials.steel} position={[0, 0.16, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.34, 0.32, 0.3]} />
        <Part geometry={GEO.box} material={materials.cloth} position={[0, 0.3, 0]} scale={[0.34, 0.1, 0.42]} />
        {[
          [0.24, -0.02, 0.14],
          [0.24, -0.02, -0.14],
          [-0.24, -0.02, 0.14],
          [-0.24, -0.02, -0.14],
        ].map(([x, y, z]) => (
          <Part
            key={`${x}-${z}`}
            geometry={GEO.cylinder}
            material={materials.steelDark}
            position={[x, y - 0.08, z]}
            scale={[0.09, 0.26, 0.09]}
          />
        ))}
        <Part geometry={GEO.cylinderTaper} material={materials.steel} position={[0.26, 0.34, 0]} rotation={[0, 0, -0.6]} scale={[0.18, 0.38, 0.18]} />
        <Part geometry={GEO.box} material={materials.steel} position={[0.44, 0.5, 0]} rotation={[0, 0, -0.2]} scale={[0.26, 0.14, 0.16]} />
        <Part geometry={GEO.coneFaceted} material={materials.gold} position={[0.44, 0.56, 0]} rotation={[0, 0, Math.PI]} scale={[0.07, 0.16, 0.07]} />
        <Part geometry={GEO.box} material={materials.rune} position={[0.48, 0.5, 0.09]} scale={[0.05, 0.02, 0.02]} />
      </group>
      <group name={RIG_NODES.head} position={[-0.06, 0.78, 0]}>
        <Part geometry={GEO.sphere} material={materials.cloth} scale={[0.2, 0.22, 0.2]} />
        <Part geometry={GEO.coneFaceted} material={materials.steel} position={[0, 0.14, 0]} scale={[0.2, 0.2, 0.2]} />
      </group>
      <group name={RIG_NODES.rightArm} position={[-0.1, 0.74, 0.12]} rotation={[0.2, 0, 0.35]}>
        <Part geometry={GEO.capsule} material={materials.steel} position={[0, -0.05, 0]} scale={[0.1, 0.1, 0.1]} />
        <group name={RIG_NODES.weapon} position={[0.1, 0.02, 0.1]} rotation={[Math.PI / 2 - 0.5, 0, 0]}>
          <Part geometry={GEO.cylinderSlim} material={materials.leather} scale={[0.05, 0.86, 0.05]} />
          <Part geometry={GEO.coneFaceted} material={materials.steel} position={[0, 0.5, 0]} scale={[0.09, 0.22, 0.09]} />
          <Part geometry={GEO.torusThin} material={materials.gold} position={[0, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.12, 0.12, 0.12]} />
        </group>
      </group>
      <group name={RIG_NODES.leftArm} position={[-0.1, 0.74, -0.12]} rotation={[-0.2, 0, 0.35]}>
        <Part geometry={GEO.capsule} material={materials.steel} position={[0, -0.05, 0]} scale={[0.1, 0.1, 0.1]} />
        <Part geometry={GEO.shield} material={materials.steelDark} position={[0.04, -0.16, -0.12]} rotation={[0, -0.4, 0]} scale={[0.34, 0.34, 0.34]} />
      </group>
    </group>
  );
}

function Bishop({ materials }: RigProps): JSX.Element {
  return (
    <group name={RIG_NODES.root}>
      <group name={RIG_NODES.base}>
        <Part geometry={GEO.plinth} material={materials.steelDark} scale={[0.96, 1, 0.96]} receiveShadow />
      </group>
      <group name={RIG_NODES.torso} position={[0, 0.24, 0]}>
        <Part geometry={GEO.cylinderTaperStrong} material={materials.cloth} position={[0, 0.34, 0]} scale={[0.62, 0.72, 0.62]} />
        <Part geometry={GEO.cylinderTaper} material={materials.steel} position={[0, 0.6, 0]} scale={[0.34, 0.26, 0.34]} />
        <Part geometry={GEO.torus} material={materials.gold} position={[0, 0.44, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.5, 0.5, 0.1]} />
        <Part geometry={GEO.sphere} material={materials.gold} position={[0, 0.32, 0.24]} scale={[0.08, 0.12, 0.06]} />
        <Part geometry={GEO.box} material={materials.rune} position={[0, 0.5, 0.29]} scale={[0.12, 0.24, 0.02]} />
      </group>
      <group name={RIG_NODES.head} position={[0, 0.96, 0]}>
        <Part geometry={GEO.sphere} material={materials.cloth} scale={[0.2, 0.22, 0.2]} />
        <Part geometry={GEO.cone} material={materials.cloth} position={[0, 0.16, -0.02]} rotation={[0.1, 0, 0]} scale={[0.3, 0.34, 0.3]} />
        <Part geometry={GEO.box} material={materials.rune} position={[0, 0.02, 0.15]} scale={[0.06, 0.06, 0.02]} />
      </group>
      <group name={RIG_NODES.rightArm} position={[0.26, 0.86, 0.04]} rotation={[0.15, 0, -0.25]}>
        <Part geometry={GEO.capsule} material={materials.cloth} position={[0, -0.1, 0]} scale={[0.1, 0.12, 0.1]} />
        <group name={RIG_NODES.weapon} position={[0.04, 0.02, 0.02]}>
          <Part geometry={GEO.cylinderSlim} material={materials.wood} scale={[0.045, 1.28, 0.045]} />
          <Part geometry={GEO.torusThin} material={materials.gold} position={[0, 0.44, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.16, 0.16, 0.16]} />
          <Part geometry={GEO.octahedron} material={materials.crystal} position={[0, 0.72, 0]} scale={[0.16, 0.24, 0.16]} />
          <Part geometry={GEO.torusThin} material={materials.rune} position={[0, 0.72, 0]} rotation={[0.5, 0.4, 0]} scale={[0.4, 0.4, 0.4]} />
        </group>
      </group>
      <group name={RIG_NODES.leftArm} position={[-0.26, 0.86, 0.04]} rotation={[0.3, 0, 0.22]}>
        <Part geometry={GEO.capsule} material={materials.cloth} position={[0, -0.1, 0]} scale={[0.1, 0.12, 0.1]} />
        <Part geometry={GEO.box} material={materials.leather} position={[-0.02, -0.2, 0.06]} rotation={[0.2, 0, 0]} scale={[0.16, 0.2, 0.04]} />
        <Part geometry={GEO.box} material={materials.rune} position={[-0.02, -0.2, 0.085]} scale={[0.08, 0.1, 0.01]} />
      </group>
    </group>
  );
}

function Queen({ materials }: RigProps): JSX.Element {
  return (
    <group name={RIG_NODES.root}>
      <group name={RIG_NODES.base}>
        <Part geometry={GEO.plinth} material={materials.gold} scale={[1, 1.05, 1]} receiveShadow />
        <RuneCollar materials={materials} radius={0.34} y={0.2} />
      </group>
      <group name={RIG_NODES.cape} position={[0, 0.62, -0.18]} rotation={[0.12, 0, 0]}>
        <Part geometry={GEO.cape} material={materials.cape} scale={[0.92, 1.05, 1]} />
      </group>
      <group name={RIG_NODES.torso} position={[0, 0.26, 0]}>
        <Part geometry={GEO.cylinderTaperStrong} material={materials.steel} position={[0, 0.36, 0]} scale={[0.56, 0.7, 0.56]} />
        <Part geometry={GEO.cylinderTaper} material={materials.gold} position={[0, 0.62, 0]} scale={[0.36, 0.2, 0.36]} />
        <Part geometry={GEO.torus} material={materials.gold} position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.44, 0.44, 0.12]} />
        <Part geometry={GEO.sphere} material={materials.steel} position={[0.2, 0.58, 0]} scale={[0.2, 0.16, 0.2]} />
        <Part geometry={GEO.sphere} material={materials.steel} position={[-0.2, 0.58, 0]} scale={[0.2, 0.16, 0.2]} />
        <Part geometry={GEO.box} material={materials.rune} position={[0, 0.44, 0.25]} scale={[0.1, 0.2, 0.02]} />
      </group>
      <group name={RIG_NODES.head} position={[0, 0.98, 0]}>
        <Part geometry={GEO.sphere} material={materials.cloth} scale={[0.21, 0.23, 0.21]} />
        <Part geometry={GEO.coneFaceted} material={materials.steel} position={[0, 0.14, 0]} scale={[0.22, 0.22, 0.22]} />
        {[-1, 1].map((side) => (
          <Part
            key={side}
            geometry={GEO.coneFaceted}
            material={materials.gold}
            position={[side * 0.16, 0.1, -0.02]}
            rotation={[0, 0, side * 0.9]}
            scale={[0.09, 0.22, 0.09]}
          />
        ))}
        <Part geometry={GEO.box} material={materials.rune} position={[0, 0.02, 0.155]} scale={[0.07, 0.02, 0.02]} />
      </group>
      <group name={RIG_NODES.rightArm} position={[0.24, 0.84, 0.04]} rotation={[0.1, 0, -0.35]}>
        <Part geometry={GEO.capsule} material={materials.steel} position={[0, -0.08, 0]} scale={[0.11, 0.12, 0.11]} />
        <group name={RIG_NODES.weapon} position={[0.05, -0.1, 0.05]} rotation={[Math.PI / 2 - 0.35, 0, 0]}>
          <Part geometry={GEO.box} material={materials.leather} scale={[0.045, 0.24, 0.045]} />
          <Part geometry={GEO.box} material={materials.steel} position={[0, 0.52, 0]} scale={[0.09, 0.9, 0.026]} />
          <Part geometry={GEO.box} material={materials.gold} position={[0, 0.16, 0]} scale={[0.28, 0.05, 0.06]} />
          <Part geometry={GEO.box} material={materials.rune} position={[0, 0.52, 0.016]} scale={[0.02, 0.78, 0.004]} />
        </group>
      </group>
      <group name={RIG_NODES.leftArm} position={[-0.24, 0.84, 0.04]} rotation={[0.2, 0, 0.3]}>
        <Part geometry={GEO.capsule} material={materials.steel} position={[0, -0.08, 0]} scale={[0.11, 0.12, 0.11]} />
        <Part geometry={GEO.shield} material={materials.gold} position={[-0.04, -0.2, 0.1]} rotation={[0, 0.3, 0.1]} scale={[0.3, 0.3, 0.3]} />
      </group>
    </group>
  );
}

function King({ materials }: RigProps): JSX.Element {
  return (
    <group name={RIG_NODES.root}>
      <group name={RIG_NODES.base}>
        <Part geometry={GEO.plinth} material={materials.steelDark} scale={[1.04, 1.1, 1.04]} receiveShadow />
        <RuneCollar materials={materials} radius={0.36} y={0.22} />
      </group>
      <group name={RIG_NODES.cape} position={[0, 0.68, -0.2]} rotation={[0.1, 0, 0]}>
        <Part geometry={GEO.cape} material={materials.cape} scale={[1.02, 1.15, 1]} />
      </group>
      <group name={RIG_NODES.torso} position={[0, 0.28, 0]}>
        <Part geometry={GEO.cylinderTaperStrong} material={materials.steel} position={[0, 0.4, 0]} scale={[0.6, 0.78, 0.6]} />
        <Part geometry={GEO.cylinderTaper} material={materials.gold} position={[0, 0.7, 0]} scale={[0.4, 0.22, 0.4]} />
        <Part geometry={GEO.torus} material={materials.gold} position={[0, 0.32, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.48, 0.48, 0.14]} />
        <Part geometry={GEO.box} material={materials.gold} position={[0, 0.5, 0.24]} scale={[0.22, 0.26, 0.08]} />
        <Part geometry={GEO.box} material={materials.rune} position={[0, 0.5, 0.285]} scale={[0.1, 0.14, 0.02]} />
        <Part geometry={GEO.sphere} material={materials.steel} position={[0.22, 0.64, 0]} scale={[0.22, 0.18, 0.22]} />
        <Part geometry={GEO.sphere} material={materials.steel} position={[-0.22, 0.64, 0]} scale={[0.22, 0.18, 0.22]} />
      </group>
      <group name={RIG_NODES.head} position={[0, 1.08, 0]}>
        <Part geometry={GEO.sphere} material={materials.cloth} scale={[0.22, 0.24, 0.22]} />
        <Part geometry={GEO.crown} material={materials.gold} position={[0, 0.19, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.34, 0.34, 0.5]} />
        <Part geometry={GEO.torusThin} material={materials.rune} position={[0, 0.13, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.34, 0.34, 0.34]} />
        <Part geometry={GEO.box} material={materials.rune} position={[0, 0.03, 0.165]} scale={[0.08, 0.02, 0.02]} />
      </group>
      <group name={RIG_NODES.rightArm} position={[0.26, 0.92, 0.04]} rotation={[0.08, 0, -0.3]}>
        <Part geometry={GEO.capsule} material={materials.steel} position={[0, -0.1, 0]} scale={[0.12, 0.13, 0.12]} />
        <group name={RIG_NODES.weapon} position={[0.05, -0.12, 0.06]} rotation={[Math.PI / 2 - 0.25, 0, 0]}>
          <Part geometry={GEO.box} material={materials.leather} scale={[0.05, 0.28, 0.05]} />
          <Part geometry={GEO.box} material={materials.steel} position={[0, 0.6, 0]} scale={[0.1, 1.05, 0.03]} />
          <Part geometry={GEO.box} material={materials.gold} position={[0, 0.2, 0]} scale={[0.32, 0.06, 0.07]} />
          <Part geometry={GEO.sphere} material={materials.gold} position={[0, 0.02, 0]} scale={[0.09, 0.09, 0.09]} />
        </group>
      </group>
      <group name={RIG_NODES.leftArm} position={[-0.26, 0.92, 0.04]} rotation={[0.16, 0, 0.28]}>
        <Part geometry={GEO.capsule} material={materials.steel} position={[0, -0.1, 0]} scale={[0.12, 0.13, 0.12]} />
        <Part geometry={GEO.shield} material={materials.steelDark} position={[-0.04, -0.24, 0.12]} rotation={[0, 0.25, 0.06]} scale={[0.34, 0.34, 0.34]} />
        <Part geometry={GEO.torusThin} material={materials.gold} position={[-0.04, -0.24, 0.16]} rotation={[0, 0.25, 0.06]} scale={[0.1, 0.1, 0.1]} />
      </group>
    </group>
  );
}

const BUILDERS: Record<PieceType, (props: RigProps) => JSX.Element> = {
  p: Pawn,
  n: Knight,
  b: Bishop,
  r: Rook,
  q: Queen,
  k: King,
};

export interface Piece3DProps {
  piece: BoardPiece;
  selected: boolean;
  ghostId?: string;
}

export function Piece3D({ piece, selected, ghostId }: Piece3DProps): JSX.Element {
  const materials = useMemo(() => materialsForColor(piece.color), [piece.color]);
  const Builder = BUILDERS[piece.type];
  const rootRef = useRef<THREE.Group>(null);
  const position = useMemo(
    () => squareToWorld(ghostId ? piece.square : resolveMountSquare(piece.square)),
    [piece.square, ghostId],
  );
  const rotation = piece.color === 'b' ? Math.PI : 0;
  const scale = pieceScale(piece.type) * 0.82;
  const lift = selected ? 0.06 : 0;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const handle = createPieceHandle({
      square: piece.square,
      color: piece.color,
      type: piece.type,
      root,
      homeRotationY: rotation,
    });
    return ghostId ? combatDirector.registerGhost(ghostId, handle) : combatDirector.registerPiece(handle);
  }, [piece.square, piece.color, piece.type, rotation, ghostId]);

  return (
    <group
      ref={rootRef}
      name={`piece-${piece.color}-${piece.type}-${piece.square}`}
      position={[position.x, PIECE_Y + lift, position.z]}
      rotation={[0, rotation, 0]}
      scale={scale}
    >
      <Builder materials={materials} />
    </group>
  );
}
