import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { JSX } from 'react';
import * as THREE from 'three';
import { combatDirector, createPieceHandle } from '../animation/CombatDirector';
import { PIECE_GLYPHS } from '../core/constants';
import type { BoardPiece, PieceType } from '../core/types';
import { useGameStore } from '../store/useGameStore';
import { PIECE_Y, PIECE_TOP, GEO, pieceScale, squareToWorld } from './geometry';
import { materialsForColor } from './materials';
import type { FactionMaterials } from './materials';
import { ModelPiece } from './ModelPiece';
import type { ClipPlayback } from './ModelPiece';
import { ModelBoundary } from './models/ModelBoundary';
import { modelAvailability } from './models/modelRegistry';
import { MODEL_TARGET_HEIGHT, pieceYaw } from './models/modelTint';
import { useModelStatus, useProbeDone } from './models/useModelAvailability';
import { RIG_NODES } from './rig';
import { createEmblemTexture } from './textures';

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

function StauntonBase({ materials, radius = 1, gold = false }: RigProps & { radius?: number; gold?: boolean }): JSX.Element {
  return (
    <group name={RIG_NODES.base}>
      <Part
        geometry={GEO.stauntonBase}
        material={materials.steelDark}
        scale={[radius, 1, radius]}
        receiveShadow
      />
      <Part
        geometry={GEO.bead}
        material={gold ? materials.gold : materials.steel}
        position={[0, 0.16, 0]}
        scale={[radius * 0.94, 1, radius * 0.94]}
      />
    </group>
  );
}

function Pedestal({ materials }: RigProps): JSX.Element {
  return (
    <group name={RIG_NODES.base}>
      <mesh
        name="pedestal-base"
        geometry={GEO.cylinder}
        material={materials.pedestal}
        position={[0, -PIECE_Y / 2, 0]}
        scale={[0.7, PIECE_Y, 0.7]}
        castShadow
        receiveShadow
      />
      <mesh
        name="pedestal-ring"
        geometry={GEO.torusThin}
        material={materials.pedestalRing}
        position={[0, -PIECE_Y + 0.012, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[0.7, 0.7, 1]}
        castShadow
      />
      <mesh
        name="pedestal-lip"
        geometry={GEO.torusThin}
        material={materials.pedestalRing}
        position={[0, -0.014, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[0.67, 0.67, 1]}
        castShadow
      />
    </group>
  );
}

function Pawn({ materials }: RigProps): JSX.Element {
  return (
    <group name={RIG_NODES.root}>
      <StauntonBase materials={materials} radius={0.9} />
      <group name={RIG_NODES.torso} position={[0, 0.21, 0]}>
        <Part geometry={GEO.stem} material={materials.cloth} position={[0, 0.04, 0]} scale={[0.96, 1.14, 0.96]} />
        <Part geometry={GEO.box} material={materials.steel} position={[0, 0.3, 0.02]} scale={[0.31, 0.19, 0.23]} />
        <Part geometry={GEO.box} material={materials.leather} position={[0, 0.14, 0]} scale={[0.35, 0.05, 0.27]} />
        <Part geometry={GEO.sphere} material={materials.steel} position={[0.18, 0.36, 0]} scale={[0.18, 0.14, 0.18]} />
        <Part geometry={GEO.sphere} material={materials.steel} position={[-0.18, 0.36, 0]} scale={[0.18, 0.14, 0.18]} />
        <Part geometry={GEO.box} material={materials.rune} position={[0, 0.33, 0.14]} scale={[0.06, 0.03, 0.01]} />
      </group>
      <group name={RIG_NODES.head} position={[0, 0.72, 0]}>
        <Part geometry={GEO.pawnHelm} material={materials.steel} scale={[1, 1.06, 1]} />
        <Part geometry={GEO.box} material={materials.steelDark} position={[0, 0.06, 0.19]} scale={[0.27, 0.11, 0.07]} />
        <Part geometry={GEO.box} material={materials.rune} position={[0, 0.075, 0.235]} scale={[0.15, 0.015, 0.012]} />
        <Part geometry={GEO.box} material={materials.iron} position={[0, 0.15, 0.05]} scale={[0.09, 0.04, 0.24]} />
        <Part geometry={GEO.pyramid} material={materials.gold} position={[0, 0.31, 0]} rotation={[0, Math.PI / 4, 0]} scale={[0.1, 0.13, 0.1]} />
      </group>
      <group name={RIG_NODES.rightArm} position={[0.2, 0.6, 0.04]} rotation={[0.18, 0, -0.16]}>
        <Part geometry={GEO.capsule} material={materials.cloth} position={[0, -0.05, 0]} scale={[0.1, 0.1, 0.1]} />
        <group name={RIG_NODES.weapon} position={[0.01, -0.02, 0.06]} rotation={[0.3, 0, 0]}>
          <Part geometry={GEO.cylinderSlim} material={materials.leather} scale={[0.045, 0.62, 0.045]} />
          <Part geometry={GEO.pyramid} material={materials.steel} position={[0, 0.4, 0]} scale={[0.09, 0.2, 0.09]} />
          <Part geometry={GEO.box} material={materials.gold} position={[0, 0.16, 0]} scale={[0.11, 0.025, 0.06]} />
        </group>
      </group>
      <group name={RIG_NODES.leftArm} position={[-0.2, 0.58, 0.05]} rotation={[0.05, 0, 0.2]}>
        <Part geometry={GEO.capsule} material={materials.cloth} position={[0, -0.04, 0]} scale={[0.1, 0.09, 0.1]} />
        <group name={RIG_NODES.shield} position={[-0.03, -0.05, 0.11]} rotation={[-1.42, 0, 0.16]}>
          <Part geometry={GEO.roundShield} material={materials.steelDark} scale={[0.62, 0.62, 0.62]} />
          <Part geometry={GEO.sphere} material={materials.gold} position={[0, 0.07, 0]} scale={[0.08, 0.08, 0.08]} />
        </group>
      </group>
    </group>
  );
}

function Rook({ materials }: RigProps): JSX.Element {
  const bricks = useMemo(() => {
    const items: { position: Vec3; rotation: Vec3 }[] = [];
    for (const row of [0.2, 0.4]) {
      for (let index = 0; index < 8; index += 1) {
        const angle = (index / 8) * Math.PI * 2 + (row > 0.2 ? Math.PI / 8 : 0);
        items.push({
          position: [Math.sin(angle) * 0.325, row, Math.cos(angle) * 0.325],
          rotation: [0, angle, 0],
        });
      }
    }
    return items;
  }, []);

  const merlons = useMemo(() => {
    const items: { position: Vec3; rotation: Vec3 }[] = [];
    for (let index = 0; index < 6; index += 1) {
      const angle = (index / 6) * Math.PI * 2;
      items.push({
        position: [Math.sin(angle) * 0.28, 0.06, Math.cos(angle) * 0.28],
        rotation: [0, angle, 0],
      });
    }
    return items;
  }, []);

  return (
    <group name={RIG_NODES.root}>
      <StauntonBase materials={materials} radius={1} />
      <group name={RIG_NODES.torso} position={[0, 0.2, 0]}>
        <Part geometry={GEO.rookTower} material={materials.steel} scale={[1, 1.2, 1]} />
        {bricks.map((brick, index) => (
          <Part
            key={`brick-${index}`}
            geometry={GEO.box}
            material={index % 2 === 0 ? materials.steelDark : materials.steel}
            position={brick.position}
            rotation={brick.rotation}
            scale={[0.14, 0.035, 0.05]}
          />
        ))}
        <Part
          geometry={GEO.rookDoor}
          material={materials.steelDark}
          position={[0, 0.02, 0.315]}
          scale={[1, 1, 1.4]}
        />
        <Part geometry={GEO.box} material={materials.iron} position={[0, 0.4, 0]} scale={[0.5, 0.03, 0.5]} />
        <Part geometry={GEO.cylinderSlim} material={materials.leather} position={[0.3, 0.5, 0.04]} rotation={[0, 0, -0.35]} scale={[0.05, 0.28, 0.05]} />
        <Part geometry={GEO.coneFaceted} material={materials.rune} position={[0.34, 0.66, 0.04]} scale={[0.09, 0.13, 0.09]} />
        <Part geometry={GEO.cylinderSlim} material={materials.leather} position={[-0.3, 0.5, 0.04]} rotation={[0, 0, 0.35]} scale={[0.05, 0.28, 0.05]} />
        <Part geometry={GEO.coneFaceted} material={materials.rune} position={[-0.34, 0.66, 0.04]} scale={[0.09, 0.13, 0.09]} />
      </group>
      <group name={RIG_NODES.head} position={[0, 0.92, 0]}>
        <Part geometry={GEO.cylinderTaper} material={materials.steelDark} scale={[0.78, 0.06, 0.78]} />
        {merlons.map((merlon, index) => (
          <Part
            key={`merlon-${index}`}
            geometry={GEO.box}
            material={materials.steel}
            position={merlon.position}
            rotation={merlon.rotation}
            scale={[0.18, 0.16, 0.1]}
          />
        ))}
        <Part geometry={GEO.box} material={materials.rune} position={[0, 0.02, 0.34]} scale={[0.16, 0.02, 0.012]} />
      </group>
      <group name={RIG_NODES.rightArm} position={[0.34, 0.56, 0.02]} rotation={[0, 0, -0.06]}>
        <Part geometry={GEO.cylinder} material={materials.iron} rotation={[Math.PI / 2, 0, 0]} position={[0.06, 0, 0.16]} scale={[0.16, 0.34, 0.16]} />
        <group name={RIG_NODES.weapon} position={[0.06, 0, 0.33]}>
          <Part geometry={GEO.cylinderTaper} material={materials.steelDark} rotation={[Math.PI / 2, 0, 0]} scale={[0.15, 0.16, 0.15]} />
          <Part geometry={GEO.box} material={materials.gold} position={[0, 0, 0.06]} scale={[0.19, 0.19, 0.02]} />
        </group>
      </group>
      <group name={RIG_NODES.leftArm} position={[-0.34, 0.56, 0.02]} rotation={[0, 0, 0.06]}>
        <Part geometry={GEO.cylinder} material={materials.iron} rotation={[Math.PI / 2, 0, 0]} position={[-0.06, 0, 0.16]} scale={[0.16, 0.34, 0.16]} />
        <group name={RIG_NODES.shield} position={[-0.06, 0, 0.33]}>
          <Part geometry={GEO.cylinderTaper} material={materials.steelDark} rotation={[Math.PI / 2, 0, 0]} scale={[0.15, 0.16, 0.15]} />
          <Part geometry={GEO.box} material={materials.gold} position={[0, 0, 0.06]} scale={[0.19, 0.19, 0.02]} />
        </group>
      </group>
    </group>
  );
}

function Knight({ materials }: RigProps): JSX.Element {
  return (
    <group name={RIG_NODES.root}>
      <StauntonBase materials={materials} radius={1} />
      <group name={RIG_NODES.torso} position={[0, 0.22, 0]}>
        <Part geometry={GEO.capsule} material={materials.cloth} position={[0, 0.16, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.44, 0.42, 0.36]} />
        <Part geometry={GEO.box} material={materials.steel} position={[0, 0.22, 0.23]} scale={[0.4, 0.26, 0.1]} />
        <Part geometry={GEO.box} material={materials.gold} position={[0, 0.3, 0.285]} scale={[0.24, 0.05, 0.03]} />
        <Part geometry={GEO.box} material={materials.cloth} position={[0, 0.06, -0.02]} scale={[0.52, 0.16, 0.5]} />
        {[
          [0.22, 0.14],
          [0.22, -0.14],
          [-0.22, 0.14],
          [-0.22, -0.14],
        ].map(([x, z]) => (
          <Part
            key={`leg-${x}-${z}`}
            geometry={GEO.cylinderSlim}
            material={materials.steelDark}
            position={[x, 0.02, z]}
            scale={[0.075, 0.2, 0.075]}
          />
        ))}
      </group>
      <group name={RIG_NODES.head} position={[0, 0.84, 0]}>
        <Part geometry={GEO.knightHead} material={materials.steel} scale={[1.12, 1.12, 1.04]} />
        <Part geometry={GEO.sphere} material={materials.steelDark} position={[0, 0.0, 0.2]} scale={[0.24, 0.24, 0.24]} />
        <Part geometry={GEO.box} material={materials.gold} position={[0, -0.06, 0.28]} scale={[0.16, 0.05, 0.05]} />
        <Part geometry={GEO.pyramid} material={materials.steel} position={[0.08, 0.26, -0.02]} rotation={[0.18, 0, 0.06]} scale={[0.07, 0.19, 0.07]} />
        <Part geometry={GEO.pyramid} material={materials.steel} position={[-0.08, 0.26, -0.02]} rotation={[0.18, 0, -0.06]} scale={[0.07, 0.19, 0.07]} />
        <Part geometry={GEO.box} material={materials.cloth} position={[0, 0.06, -0.19]} rotation={[0.1, 0, 0]} scale={[0.05, 0.34, 0.16]} />
        <Part geometry={GEO.sphereDetail} material={materials.eye} position={[0.1, 0.04, 0.2]} scale={[0.05, 0.05, 0.05]} />
        <Part geometry={GEO.sphereDetail} material={materials.eye} position={[-0.1, 0.04, 0.2]} scale={[0.05, 0.05, 0.05]} />
      </group>
      <group name={RIG_NODES.rightArm} position={[0.16, 0.8, 0.12]} rotation={[0.15, 0, -0.3]}>
        <Part geometry={GEO.capsule} material={materials.steel} position={[0, -0.05, 0]} scale={[0.1, 0.1, 0.1]} />
        <group name={RIG_NODES.weapon} position={[0.02, 0.02, 0.24]} rotation={[Math.PI / 2 - 0.12, 0, 0]}>
          <Part geometry={GEO.cylinderSlim} material={materials.leather} scale={[0.05, 1.15, 0.05]} />
          <Part geometry={GEO.pyramid} material={materials.steel} position={[0, 0.68, 0]} scale={[0.1, 0.26, 0.1]} />
          <Part geometry={GEO.box} material={materials.gold} position={[0, 0.46, 0]} scale={[0.15, 0.03, 0.03]} />
          <Part geometry={GEO.box} material={materials.cloth} position={[0, 0.52, 0.03]} rotation={[0, 0, 0.2]} scale={[0.16, 0.16, 0.012]} />
        </group>
      </group>
      <group name={RIG_NODES.leftArm} position={[-0.18, 0.78, 0.02]} rotation={[0.05, 0, 0.28]}>
        <Part geometry={GEO.capsule} material={materials.steel} position={[0, -0.04, 0]} scale={[0.1, 0.1, 0.1]} />
        <group name={RIG_NODES.shield} position={[-0.04, -0.1, 0.06]} rotation={[-1.4, 0, -0.12]}>
          <Part geometry={GEO.roundShield} material={materials.steelDark} scale={[0.5, 0.5, 0.5]} />
          <Part geometry={GEO.box} material={materials.gold} position={[0, 0.06, 0]} scale={[0.2, 0.03, 0.03]} />
        </group>
      </group>
    </group>
  );
}

function Bishop({ materials }: RigProps): JSX.Element {
  return (
    <group name={RIG_NODES.root}>
      <StauntonBase materials={materials} radius={0.94} />
      <group name={RIG_NODES.torso} position={[0, 0.2, 0]}>
        <Part geometry={GEO.robe} material={materials.cloth} scale={[1, 1.16, 1]} />
        <Part geometry={GEO.box} material={materials.steelDark} position={[0, 0.24, 0.18]} scale={[0.26, 0.3, 0.08]} />
        <Part geometry={GEO.cross} material={materials.gold} position={[0, 0.3, 0.23]} scale={[0.9, 0.9, 0.9]} />
        <Part geometry={GEO.box} material={materials.gold} position={[0, 0.12, 0]} scale={[0.36, 0.035, 0.36]} />
        <Part geometry={GEO.sphere} material={materials.steel} position={[0.2, 0.44, 0]} scale={[0.16, 0.14, 0.16]} />
        <Part geometry={GEO.sphere} material={materials.steel} position={[-0.2, 0.44, 0]} scale={[0.16, 0.14, 0.16]} />
      </group>
      <group name={RIG_NODES.head} position={[0, 0.86, 0]}>
        <Part geometry={GEO.sphereDetail} material={materials.cloth} scale={[0.34, 0.36, 0.34]} />
        <Part geometry={GEO.mitre} material={materials.cloth} position={[0, 0.16, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1.05, 1.15, 1.05]} />
        <Part geometry={GEO.box} material={materials.steelDark} position={[0, 0.28, 0]} scale={[0.02, 0.26, 0.34]} />
        <Part geometry={GEO.box} material={materials.steelDark} position={[0, 0.28, 0]} scale={[0.34, 0.26, 0.02]} />
        <Part geometry={GEO.crossSmall} material={materials.gold} position={[0, 0.62, 0]} scale={[1, 1, 1]} />
        <Part geometry={GEO.box} material={materials.rune} position={[0, 0.06, 0.18]} scale={[0.05, 0.02, 0.01]} />
      </group>
      <group name={RIG_NODES.rightArm} position={[0.26, 0.78, 0.06]} rotation={[0.12, 0, -0.22]}>
        <Part geometry={GEO.capsule} material={materials.cloth} position={[0, -0.08, 0]} scale={[0.1, 0.12, 0.1]} />
        <group name={RIG_NODES.weapon} position={[0.03, 0.02, 0.02]}>
          <Part geometry={GEO.cylinderSlim} material={materials.wood} scale={[0.045, 1.32, 0.045]} />
          <Part geometry={GEO.sphere} material={materials.gold} position={[0, 0.6, 0]} scale={[0.075, 0.075, 0.075]} />
          <Part geometry={GEO.cylinderSlim} material={materials.gold} position={[0, 0.68, 0.04]} rotation={[0.55, 0, 0]} scale={[0.05, 0.18, 0.05]} />
          <Part geometry={GEO.cylinderSlim} material={materials.gold} position={[0, 0.72, 0.13]} rotation={[1.35, 0, 0]} scale={[0.05, 0.16, 0.05]} />
          <Part geometry={GEO.sphere} material={materials.gold} position={[0, 0.68, 0.2]} scale={[0.08, 0.08, 0.08]} />
          <Part geometry={GEO.octahedron} material={materials.crystal} position={[0, 0.76, 0.2]} scale={[0.1, 0.15, 0.1]} />
        </group>
      </group>
      <group name={RIG_NODES.leftArm} position={[-0.26, 0.76, 0.06]} rotation={[0.3, 0, 0.22]}>
        <Part geometry={GEO.capsule} material={materials.cloth} position={[0, -0.08, 0]} scale={[0.1, 0.12, 0.1]} />
        <Part geometry={GEO.box} material={materials.leather} position={[-0.03, -0.18, 0.08]} rotation={[0.25, 0, 0.1]} scale={[0.2, 0.24, 0.05]} />
        <Part geometry={GEO.box} material={materials.cloth} position={[-0.03, -0.18, 0.105]} rotation={[0.25, 0, 0.1]} scale={[0.17, 0.21, 0.02]} />
      </group>
    </group>
  );
}

function Queen({ materials }: RigProps): JSX.Element {
  return (
    <group name={RIG_NODES.root}>
      <StauntonBase materials={materials} radius={1} gold />
      <group name={RIG_NODES.cape} position={[0, 0.62, -0.2]} rotation={[0.14, 0, 0]}>
        <Part geometry={GEO.cape} material={materials.cape} scale={[0.92, 1.05, 1]} />
      </group>
      <group name={RIG_NODES.torso} position={[0, 0.2, 0]}>
        <Part geometry={GEO.robe} material={materials.steel} position={[0, 0, 0]} scale={[0.9, 1.32, 0.9]} />
        <Part geometry={GEO.bead} material={materials.gold} position={[0, 0.52, 0]} scale={[0.72, 1, 0.72]} />
        <Part geometry={GEO.box} material={materials.steelDark} position={[0, 0.32, 0.2]} scale={[0.24, 0.28, 0.07]} />
        <Part geometry={GEO.box} material={materials.rune} position={[0, 0.36, 0.24]} scale={[0.05, 0.16, 0.01]} />
        <Part geometry={GEO.sphere} material={materials.steel} position={[0.21, 0.48, 0]} scale={[0.17, 0.14, 0.17]} />
        <Part geometry={GEO.sphere} material={materials.steel} position={[-0.21, 0.48, 0]} scale={[0.17, 0.14, 0.17]} />
      </group>
      <group name={RIG_NODES.head} position={[0, 0.94, 0]}>
        <Part geometry={GEO.sphereDetail} material={materials.cloth} scale={[0.36, 0.4, 0.36]} />
        <Part geometry={GEO.crownBand} material={materials.gold} position={[0, 0.17, 0]} />
        {Array.from({ length: 8 }, (_, index) => {
          const angle = (index / 8) * Math.PI * 2;
          return (
            <Part
              key={`spike-${index}`}
              geometry={GEO.pyramid}
              material={materials.gold}
              position={[Math.sin(angle) * 0.2, 0.33, Math.cos(angle) * 0.2]}
              rotation={[Math.cos(angle) * 0.16, -angle, -Math.sin(angle) * 0.16]}
              scale={[0.075, 0.2, 0.075]}
            />
          );
        })}
        <Part geometry={GEO.sphere} material={materials.crystal} position={[0, 0.2, 0.19]} scale={[0.05, 0.05, 0.05]} />
        <Part geometry={GEO.sphereDetail} material={materials.eye} position={[0.09, 0.02, 0.17]} scale={[0.035, 0.035, 0.035]} />
        <Part geometry={GEO.sphereDetail} material={materials.eye} position={[-0.09, 0.02, 0.17]} scale={[0.035, 0.035, 0.035]} />
      </group>
      <group name={RIG_NODES.rightArm} position={[0.24, 0.86, 0.06]} rotation={[0.1, 0, -0.28]}>
        <Part geometry={GEO.capsule} material={materials.steel} position={[0, -0.07, 0]} scale={[0.11, 0.12, 0.11]} />
        <group name={RIG_NODES.weapon} position={[0.03, -0.02, 0.05]} rotation={[0.1, 0, 0.05]}>
          <Part geometry={GEO.cylinderSlim} material={materials.gold} scale={[0.05, 1.05, 0.05]} />
          <Part geometry={GEO.sphere} material={materials.crystal} position={[0, 0.52, 0]} scale={[0.17, 0.17, 0.17]} />
          <Part geometry={GEO.crossSmall} material={materials.gold} position={[0, 0.68, 0]} scale={[0.9, 0.9, 0.9]} />
        </group>
      </group>
      <group name={RIG_NODES.leftArm} position={[-0.24, 0.86, 0.06]} rotation={[0.16, 0, 0.26]}>
        <Part geometry={GEO.capsule} material={materials.steel} position={[0, -0.07, 0]} scale={[0.11, 0.12, 0.11]} />
        <group name={RIG_NODES.shield} position={[-0.02, -0.16, 0.1]} rotation={[0.3, 0.3, 0.1]}>
          <Part geometry={GEO.blade} material={materials.steel} rotation={[0, 0, Math.PI / 2]} scale={[0.55, 0.55, 0.55]} />
          <Part geometry={GEO.swordGuard} material={materials.gold} />
        </group>
      </group>
    </group>
  );
}

function King({ materials }: RigProps): JSX.Element {
  const arches = useMemo(
    () =>
      Array.from({ length: 4 }, (_, index) => {
        const angle = (index / 4) * Math.PI * 2;
        return {
          position: [Math.sin(angle) * 0.15, 0.24, Math.cos(angle) * 0.15] as Vec3,
          rotation: [0.16, -angle, 0] as Vec3,
        };
      }),
    [],
  );

  return (
    <group name={RIG_NODES.root}>
      <StauntonBase materials={materials} radius={1.04} gold />
      <group name={RIG_NODES.cape} position={[0, 0.64, -0.22]} rotation={[0.16, 0, 0]}>
        <Part geometry={GEO.cape} material={materials.cape} scale={[1, 1.16, 1]} />
      </group>
      <group name={RIG_NODES.torso} position={[0, 0.2, 0]}>
        <Part geometry={GEO.robe} material={materials.steel} scale={[0.98, 1.4, 0.98]} />
        <Part geometry={GEO.box} material={materials.steelDark} position={[0, 0.34, 0.2]} scale={[0.32, 0.32, 0.08]} />
        <Part geometry={GEO.crossSmall} material={materials.gold} position={[0, 0.36, 0.25]} scale={[1.1, 1.1, 1.1]} />
        <Part geometry={GEO.bead} material={materials.gold} position={[0, 0.56, 0]} scale={[0.78, 1, 0.78]} />
        <Part geometry={GEO.sphere} material={materials.steel} position={[0.23, 0.5, 0]} scale={[0.18, 0.15, 0.18]} />
        <Part geometry={GEO.sphere} material={materials.steel} position={[-0.23, 0.5, 0]} scale={[0.18, 0.15, 0.18]} />
      </group>
      <group name={RIG_NODES.head} position={[0, 1.0, 0]}>
        <Part geometry={GEO.sphereDetail} material={materials.cloth} scale={[0.36, 0.4, 0.36]} />
        <Part geometry={GEO.crownBandTall} material={materials.gold} position={[0, 0.16, 0]} />
        {arches.map((arch, index) => (
          <Part
            key={`arch-${index}`}
            geometry={GEO.crownArch}
            material={materials.gold}
            position={arch.position}
            rotation={arch.rotation}
            scale={[1.05, 1.15, 1.05]}
          />
        ))}
        <Part geometry={GEO.cross} material={materials.gold} position={[0, 0.44, 0]} scale={[1, 1, 1]} />
        <Part geometry={GEO.sphere} material={materials.crystal} position={[0, 0.19, 0.2]} scale={[0.055, 0.055, 0.055]} />
        <Part geometry={GEO.sphereDetail} material={materials.eye} position={[0.09, 0.02, 0.18]} scale={[0.035, 0.035, 0.035]} />
        <Part geometry={GEO.sphereDetail} material={materials.eye} position={[-0.09, 0.02, 0.18]} scale={[0.035, 0.035, 0.035]} />
      </group>
      <group name={RIG_NODES.rightArm} position={[0.24, 0.9, 0.08]} rotation={[0.28, 0, -0.2]}>
        <Part geometry={GEO.capsule} material={materials.steel} position={[0, -0.07, 0]} scale={[0.12, 0.13, 0.12]} />
        <group name={RIG_NODES.weapon} position={[0.02, -0.06, 0.12]} rotation={[0.16, 0, 0]}>
          <Part geometry={GEO.cylinderSlim} material={materials.leather} position={[0, 0.18, 0]} scale={[0.045, 0.3, 0.045]} />
          <Part geometry={GEO.swordGuard} material={materials.gold} position={[0, 0.34, 0]} />
          <Part geometry={GEO.blade} material={materials.steel} position={[0, -0.36, 0]} rotation={[0, 0, Math.PI]} scale={[1.1, 1.05, 1.1]} />
          <Part geometry={GEO.sphere} material={materials.gold} position={[0, 0.03, 0]} scale={[0.08, 0.08, 0.08]} />
        </group>
      </group>
      <group name={RIG_NODES.leftArm} position={[-0.26, 0.88, 0.06]} rotation={[0.2, 0, 0.24]}>
        <Part geometry={GEO.capsule} material={materials.cloth} position={[0, -0.07, 0]} scale={[0.12, 0.13, 0.12]} />
        <group name={RIG_NODES.shield} position={[-0.02, -0.14, 0.12]}>
          <Part geometry={GEO.sphere} material={materials.gold} scale={[0.2, 0.2, 0.2]} />
          <Part geometry={GEO.crossSmall} material={materials.crystal} position={[0, 0, 0.12]} scale={[0.7, 0.7, 0.7]} />
        </group>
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
  contactShadow?: boolean;
}

function Emblem({
  type,
  color,
  height,
}: {
  type: PieceType;
  color: 'w' | 'b';
  height: number;
}): JSX.Element {
  const texture = useMemo(() => createEmblemTexture(PIECE_GLYPHS[color][type], color), [color, type]);
  return (
    <sprite name={`emblem-${color}-${type}`} position={[0, height + 0.2, 0]} scale={[0.52, 0.52, 1]}>
      <spriteMaterial map={texture} transparent depthWrite={false} depthTest={false} toneMapped={false} />
    </sprite>
  );
}

export function Piece3D({ piece, selected, ghostId, contactShadow = false }: Piece3DProps): JSX.Element {
  const materials = useMemo(() => materialsForColor(piece.color), [piece.color]);
  const Builder = BUILDERS[piece.type];
  const rootRef = useRef<THREE.Group>(null);
  const clipRef = useRef<ClipPlayback | null>(null);
  const modelStatus = useModelStatus(piece.type);
  const probeDone = useProbeDone();
  const [modelFailed, setModelFailed] = useState(false);
  const showModel = (modelStatus === 'present' || (probeDone && modelStatus === 'unknown')) && !modelFailed;
  const emblemsEnabled = useGameStore((state) => state.showEmblems);
  const isResolving = useGameStore((state) => state.isResolving);
  const showEmblems = emblemsEnabled && !ghostId && !isResolving;
  const position = squareToWorld(piece.square);
  const rotation = pieceYaw(piece.color);
  const scale = pieceScale(piece.type) * 0.82;
  const lift = selected ? 0.06 : 0;

  const handleClip = useCallback((play: ClipPlayback) => {
    clipRef.current = play;
  }, []);

  const handleModelError = useCallback(() => {
    modelAvailability.markAbsent(piece.type);
    setModelFailed(true);
  }, [piece.type]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    root.userData.playClip = (name: Parameters<ClipPlayback>[0]) => {
      clipRef.current?.(name);
    };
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
      {contactShadow ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0]} renderOrder={1}>
          <circleGeometry args={[0.92, 20]} />
          <meshBasicMaterial color="#05040a" transparent opacity={0.32} depthWrite={false} toneMapped={false} />
        </mesh>
      ) : null}
      {showModel ? <Pedestal materials={materials} /> : null}
      {showModel ? (
        <ModelBoundary onError={handleModelError} fallback={null}>
          <ModelPiece
            type={piece.type}
            color={piece.color}
            onReady={handleClip}
            fallback={<Builder materials={materials} />}
          />
        </ModelBoundary>
      ) : (
        <Builder materials={materials} />
      )}
      {showEmblems ? (
        <Emblem
          type={piece.type}
          color={piece.color}
          height={showModel ? MODEL_TARGET_HEIGHT : PIECE_TOP[piece.type]}
        />
      ) : null}
    </group>
  );
}
