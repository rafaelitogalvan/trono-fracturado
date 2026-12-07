import { useMemo, useRef } from 'react';
import type { JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GEO } from './geometry';
import { getArenaMaterials } from './materials';
import { createEmberSprite, createFlameTexture } from './textures';

interface BrazierProps {
  position: [number, number, number];
  seed: number;
  intensity?: number;
  color?: string;
  quality?: number;
}

const BARS = 8;
const EMBER_COUNT = 14;
const MAX_EMBERS = 14;

interface EmberSeed {
  y: number;
  speed: number;
  phase: number;
  radius: number;
}

function createRandom(seed: number): () => number {
  let state = Math.floor(seed * 7919) >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function emberSeeds(seed: number): EmberSeed[] {
  const random = createRandom(seed);
  return Array.from({ length: MAX_EMBERS }, () => ({
    y: random(),
    speed: 0.35 + random() * 0.5,
    phase: random() * Math.PI * 2,
    radius: 0.06 + random() * 0.14,
  }));
}

export function Brazier({
  position,
  seed,
  intensity = 26,
  color = '#ff8c3b',
  quality = 1,
}: BrazierProps): JSX.Element {
  const lightRef = useRef<THREE.PointLight>(null);
  const flameRefs = useRef<(THREE.Sprite | null)[]>([]);
  const haloRef = useRef<THREE.Sprite>(null);
  const emberMeshRef = useRef<THREE.InstancedMesh>(null);
  const embers = useRef<EmberSeed[]>(emberSeeds(seed));
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const materials = useMemo(() => getArenaMaterials(), []);
  const flameMap = useMemo(() => createFlameTexture(), []);
  const emberMap = useMemo(() => createEmberSprite(), []);
  const emberCount = quality >= 0.6 ? Math.round(EMBER_COUNT * Math.min(1, quality)) : 0;
  const flickerScale = quality < 0.4 ? 0.35 : quality < 0.8 ? 0.7 : 1;

  const barCount = quality >= 0.6 ? BARS : 5;

  const bars = useMemo(
    () =>
      Array.from({ length: barCount }, (_, index) => {
        const angle = (index / barCount) * Math.PI * 2;
        return {
          x: Math.cos(angle) * 0.29,
          z: Math.sin(angle) * 0.29,
          rotation: [0, -angle, 0] as [number, number, number],
        };
      }),
    [barCount],
  );

  const logs = useMemo(
    () => [
      { position: [0.05, -0.1, 0.02] as [number, number, number], rotation: [0.2, 0.4, 1.28] as [number, number, number] },
      { position: [-0.07, -0.11, -0.05] as [number, number, number], rotation: [0.15, -0.7, 1.42] as [number, number, number] },
      { position: [0.01, -0.08, -0.09] as [number, number, number], rotation: [-0.3, 1.1, 1.34] as [number, number, number] },
    ],
    [],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const flicker =
      Math.sin(t * 11.3 + seed) * 0.5 + Math.sin(t * 17.7 + seed * 2.3) * 0.3 + Math.sin(t * 5.1 + seed * 0.7) * 0.2;
    const light = lightRef.current;
    if (light) {
      light.intensity = intensity * (0.86 + flicker * 0.14 * flickerScale);
      light.position.set(Math.sin(t * 2.1 + seed) * 0.04, 0.16 + Math.sin(t * 3.7 + seed) * 0.03, 0);
    }
    flameRefs.current.forEach((flame, index) => {
      if (!flame) return;
      const local = Math.sin(t * (8.4 + index * 1.7) + seed + index) * (0.1 - index * 0.02);
      const stretch = 1 + local + flicker * 0.06 * flickerScale;
      const base = 0.3 - index * 0.055;
      flame.scale.set(base * (1 + flicker * 0.04), base * 1.62 * stretch, 1);
      flame.position.y = 0.16 + index * 0.03 + Math.sin(t * 6.2 + seed + index) * 0.015;
    });
    const halo = haloRef.current;
    if (halo) halo.scale.setScalar(1.25 + flicker * 0.16 * flickerScale);

    const mesh = emberMeshRef.current;
    if (mesh && emberCount > 0) {
      for (let index = 0; index < emberCount; index += 1) {
        const ember = embers.current[index];
        const life = (ember.y + t * ember.speed * 0.35) % 1;
        const radius = ember.radius * (1 - life * 0.5);
        dummy.position.set(
          Math.cos(ember.phase + t * 1.4) * radius,
          0.05 + life * 0.85,
          Math.sin(ember.phase + t * 1.4) * radius,
        );
        dummy.scale.setScalar(Math.max(0.001, 0.035 * (1 - life)));
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group name="brazier" position={position}>
      <mesh
        name="brazier-base"
        geometry={GEO.cylinderTaperStrong}
        material={materials.stoneCarved}
        position={[0, -0.36, 0]}
        scale={[0.62, 0.42, 0.62]}
        castShadow
        receiveShadow
      />
      <mesh
        name="brazier-column"
        geometry={GEO.cylinderSlim}
        material={materials.iron}
        position={[0, -0.28, 0]}
        scale={[0.16, 0.3, 0.16]}
        castShadow
      />
      <mesh
        name="brazier-bowl"
        geometry={GEO.cylinderTaper}
        material={materials.iron}
        position={[0, -0.08, 0]}
        scale={[0.72, 0.22, 0.72]}
        castShadow
        receiveShadow
      />
      <mesh
        name="brazier-hoop-low"
        geometry={GEO.torus}
        material={materials.bronze}
        position={[0, 0.0, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[0.66, 0.66, 0.6]}
        castShadow
      />
      <mesh
        name="brazier-hoop-high"
        geometry={GEO.torusThin}
        material={materials.bronze}
        position={[0, 0.11, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[0.7, 0.7, 0.7]}
        castShadow
      />
      {bars.map((bar, index) => (
        <mesh
          key={`brazier-bar-${index}`}
          name="brazier-bar"
          geometry={GEO.box}
          material={materials.iron}
          position={[bar.x, 0.05, bar.z]}
          rotation={bar.rotation}
          scale={[0.035, 0.2, 0.035]}
          castShadow
        />
      ))}
      {logs.map((log, index) => (
        <mesh
          key={`brazier-log-${index}`}
          name="brazier-log"
          geometry={GEO.cylinderSlim}
          material={materials.coal}
          position={log.position}
          rotation={log.rotation}
          scale={[0.075, 0.3, 0.075]}
          castShadow
        />
      ))}
      {logs.map((log, index) => (
        <mesh
          key={`brazier-coal-${index}`}
          name="brazier-coal"
          geometry={GEO.sphere}
          material={materials.emberGlow}
          position={[log.position[0] * 1.3, log.position[1] + 0.05, log.position[2] * 1.3]}
          scale={[0.075, 0.05, 0.075]}
        />
      ))}
      {[0, 1, 2].map((index) => (
        <sprite
          key={`brazier-flame-${index}`}
          ref={(node) => {
            flameRefs.current[index] = node;
          }}
          name="brazier-flame"
          position={[0, 0.16 + index * 0.03, 0]}
          scale={[0.3 - index * 0.055, (0.3 - index * 0.055) * 1.62, 1]}
        >
          <spriteMaterial
            map={flameMap}
            color={new THREE.Color(index === 0 ? '#fff2cf' : index === 1 ? '#ffb562' : '#ff7a2e')}
            transparent
            opacity={index === 0 ? 0.95 : index === 1 ? 0.72 : 0.5}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </sprite>
      ))}
      <sprite ref={haloRef} name="brazier-halo" position={[0, 0.22, 0]} scale={[1.25, 1.25, 1]}>
        <spriteMaterial
          map={emberMap}
          color={new THREE.Color(color)}
          transparent
          opacity={0.3}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
      {emberCount > 0 ? (
        <instancedMesh
          ref={emberMeshRef}
          name="brazier-embers"
          args={[undefined, undefined, emberCount]}
          frustumCulled={false}
        >
          <sphereGeometry args={[0.5, 6, 5]} />
          <meshBasicMaterial
            map={emberMap}
            color={new THREE.Color('#ffb066')}
            transparent
            opacity={0.85}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </instancedMesh>
      ) : null}
      <pointLight
        ref={lightRef}
        name="brazier-light"
        color={color}
        intensity={intensity}
        distance={11}
        decay={2}
        position={[0, 0.16, 0]}
        castShadow={false}
      />
    </group>
  );
}
