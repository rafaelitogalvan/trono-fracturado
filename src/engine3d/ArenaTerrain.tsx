import { useMemo, useRef } from 'react';
import type { JSX } from 'react';
import { Environment, Lightformer, Sky, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AmbienceId } from '../campaign/ambience';
import { getAmbience } from '../campaign/ambience';
import { useSettingsStore } from '../store/useSettingsStore';
import { qualityFor } from '../settings/preferences';
import type { GraphicsQuality } from '../settings/preferences';
import type { GroundKind } from './textures';
import { createGroundTextures } from './textures';
import {
  TERRAIN_FLAT_RADIUS,
  TERRAIN_OUTER_RADIUS,
  TERRAIN_SEGMENTS,
  bobbingTransform,
  mulberry32,
  particleCount,
  scatterField,
  terrainHeight,
  windOffset,
} from './terrainProfile';

type Position = [number, number, number];
type PropMotion = 'sway' | 'bob';
type Prop = { model: string; at: Position; height: number; yaw?: number; motion?: PropMotion };

const at = (model: string, x: number, z: number, height: number, yaw = 0, y = -0.6): Prop =>
  ({ model, at: [x, y, z], height, yaw });

const ROCKS = [at('rock', -6, -5.7, 0.7, -0.2), at('rock', 6.1, 4.7, 0.65, 0.9)];

const PROPS: Record<AmbienceId, Prop[]> = {
  meadow: [
    at('oak', -6, -5, 3.1), at('oak', 7, -7.5, 3.6, 1.3), at('oak', -9, 5.6, 3, 0.8),
    at('grass-patch', -5.7, 3.3, 0.09), at('grass-patch', 4.9, -5.1, 0.08, 1),
    at('fence', -3.8, -6, 0.82), at('fence', 0, -6, 0.82), at('fence', 3.8, -6, 0.82),
    at('well', 6.15, 2.9, 1.35, -0.6),
  ],
  harvest: [
    at('mill', -7.5, -6.7, 5.4, 0.2), at('inn', 6.4, -7.3, 3.2, -0.35),
    at('hay', -5.1, 2.4, 0.62), at('hay', -5.9, 3.4, 0.83, 0.4),
    at('hay', 5.4, -1.4, 0.68, 0.6), at('hay', 5.3, 3.6, 0.66),
    at('fence', -5.7, -1, 0.76, Math.PI / 2), at('fence', 5.6, 1.7, 0.76, Math.PI / 2),
  ],
  coast: [
    { ...at('dock', 6.3, -4, 0.9, Math.PI / 2, -0.8) },
    { ...at('ship', 9.3, -6.8, 3.7, -0.4, -0.75), motion: 'bob' },
    { ...at('rowboat', 7.3, 4, 0.7, 0.65, -0.83), motion: 'bob' },
    at('shore', 4.7, 5.2, 0.76, -0.5), at('shore', -6, -4.7, 0.85),
    { ...at('palm', -6.3, -5.5, 3.2, -0.4), motion: 'sway' },
  ],
  dawn: [
    at('fort', -6.8, -6.3, 4.1), at('inn', 6.6, -7, 3.4, -0.4), at('well', 5.8, 4.8, 1.2),
    { ...at('palm', -8.4, 4.4, 3.1, 0.6), motion: 'sway' },
    ...ROCKS,
  ],
  obsidian: [
    at('fort', 6.4, -6.1, 3.9), at('dock', -0.3, -6.5, 1.1, Math.PI / 2, -1),
    { ...at('pine', -6.3, -8, 3.7), motion: 'sway' },
    at('rock', -6, -4.6, 1.7), at('rock', 6, 4.4, 1.1, 0.75),
  ],
  storm: [
    { ...at('pine', -6, -5.7, 4), motion: 'sway' },
    { ...at('pine', 7.8, -7.3, 4.5, 1.1), motion: 'sway' },
    { ...at('pine', -7, 4.5, 3.6), motion: 'sway' },
    at('rock', 6, 4, 1.5), at('rock', -6.4, -3.3, 1.9, -0.6),
  ],
  ruins: [
    at('fort', -6.7, -6, 2.8, -0.6), at('fort', 6.4, -6.6, 2.2, 0.7),
    at('well', -6, 4.6, 0.9), at('rock', 6.3, 4.1, 1.05, -0.3),
  ],
  inferno: [
    at('fort', 0, -8.3, 5.7), at('fort', -7, -6.4, 4.7, -0.6),
    at('fort', 7, -6.7, 4.7, 0.6), at('rock', -5.7, 4.6, 0.85), at('rock', 6.2, 4.8, 0.65),
  ],
};

const GROUND_FOR: Record<AmbienceId, GroundKind> = {
  meadow: 'grass',
  harvest: 'wheat',
  coast: 'sand',
  dawn: 'grass',
  obsidian: 'obsidian',
  storm: 'stone',
  ruins: 'stone',
  inferno: 'obsidian',
};

const WIND_FOR: Record<AmbienceId, number> = {
  meadow: 1.1, harvest: 1.35, coast: 1.6, dawn: 1.0, obsidian: 0.8, storm: 2.1, ruins: 0.7, inferno: 1.2,
};

const MOTES_FOR: Record<AmbienceId, { base: number; color: string; rise: number; size: number }> = {
  meadow: { base: 110, color: '#f2d79a', rise: 0.22, size: 0.05 },
  harvest: { base: 120, color: '#f5dca6', rise: 0.2, size: 0.05 },
  coast: { base: 70, color: '#d9ecf5', rise: 0.16, size: 0.045 },
  dawn: { base: 100, color: '#ffd9a0', rise: 0.24, size: 0.05 },
  obsidian: { base: 80, color: '#b9c8f0', rise: 0.3, size: 0.045 },
  storm: { base: 60, color: '#c8d4e6', rise: 0.34, size: 0.04 },
  ruins: { base: 70, color: '#d6cab2', rise: 0.2, size: 0.045 },
  inferno: { base: 150, color: '#ff8a3c', rise: 0.55, size: 0.06 },
};

const groundCache = new Map<GroundKind, THREE.MeshStandardMaterial>();

function groundMaterial(kind: GroundKind): THREE.MeshStandardMaterial {
  const cached = groundCache.get(kind);
  if (cached) return cached;
  const textures = createGroundTextures(kind);
  for (const texture of [textures.albedo, textures.bump, textures.roughness]) {
    texture.repeat.set(9, 9);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  const material = new THREE.MeshStandardMaterial({
    map: textures.albedo,
    bumpMap: textures.bump,
    bumpScale: 0.55,
    roughnessMap: textures.roughness,
    roughness: kind === 'sand' ? 0.82 : 0.95,
    metalness: 0.04,
  });
  groundCache.set(kind, material);
  return material;
}

function Terrain({ kind }: { kind: GroundKind }): JSX.Element {
  const geometry = useMemo(() => {
    const plane = new THREE.PlaneGeometry(34, 34, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS);
    plane.rotateX(-Math.PI / 2);
    const position = plane.attributes.position as THREE.BufferAttribute;
    for (let index = 0; index < position.count; index += 1) {
      const x = position.getX(index);
      const z = position.getZ(index);
      position.setY(index, terrainHeight(x, z));
    }
    position.needsUpdate = true;
    plane.computeVertexNormals();
    return plane;
  }, []);
  const material = useMemo(() => groundMaterial(kind), [kind]);
  return (
    <mesh name="arena-ground" geometry={geometry} material={material} position={[0, -0.62, 0]} receiveShadow />
  );
}

function ArenaHorizon({ ambience, quality }: { ambience: AmbienceId; quality: GraphicsQuality }): JSX.Element {
  const palette = getAmbience(ambience);
  const sun = useMemo(() => {
    const vector = new THREE.Vector3(...palette.key.position).normalize().multiplyScalar(120);
    return [vector.x, Math.max(12, vector.y), vector.z] as [number, number, number];
  }, [palette.key.position]);
  const rayleigh = ambience === 'storm' ? 0.7 : ambience === 'inferno' ? 2.4 : 1.6;
  const turbidity = ambience === 'storm' ? 12 : ambience === 'inferno' ? 14 : 6.5;
  return (
    <group name="arena-horizon">
      <Sky distance={2400} sunPosition={sun} rayleigh={rayleigh} turbidity={turbidity} mieCoefficient={0.006} mieDirectionalG={0.78} />
      {quality.particles >= 0.5 ? (
        <Environment resolution={quality.particles > 0.9 ? 128 : 64} frames={1}>
          <Lightformer form="rect" intensity={2.1} color={palette.fill.sky} position={[0, 6, -8]} scale={[16, 8, 1]} />
          <Lightformer form="rect" intensity={1.1} color={palette.rim.color} position={[-9, 4, 3]} scale={[8, 10, 1]} />
          <Lightformer form="ring" intensity={0.8} color={palette.torch.color} position={[8, 2, 4]} scale={5} />
          <Lightformer form="rect" intensity={0.55} color={palette.fill.ground} position={[0, -6, 0]} scale={[18, 18, 1]} rotation={[Math.PI / 2, 0, 0]} />
        </Environment>
      ) : null}
    </group>
  );
}

function SceneryProp({ prop, wind }: { prop: Prop; wind: number }): JSX.Element {
  const { scene } = useGLTF(`/scenery/${prop.model}.glb`);
  const groupRef = useRef<THREE.Group>(null);
  const asset = useMemo(() => {
    const model = scene.clone(true);
    const bounds = new THREE.Box3().setFromObject(model);
    const center = bounds.getCenter(new THREE.Vector3());
    const height = Math.max(0.001, bounds.max.y - bounds.min.y);
    model.position.sub(new THREE.Vector3(center.x, bounds.min.y, center.z));
    model.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.raycast = () => undefined;
      }
    });
    return { model, height, blades: model.getObjectByName('Mill_Blades') };
  }, [scene]);

  const phase = useMemo(() => mulberry32(Math.round(prop.at[0] * 97 + prop.at[2] * 31))() * Math.PI * 2, [prop.at]);

  useFrame((state, delta) => {
    if (asset.blades) asset.blades.rotateZ(delta * 0.38 * wind);
    const group = groupRef.current;
    if (!group) return;
    if (prop.motion === 'sway') {
      group.rotation.z = windOffset(state.clock.elapsedTime * 0.55, phase, 0.045 * wind);
      group.rotation.x = windOffset(state.clock.elapsedTime * 0.42, phase + 1.7, 0.028 * wind);
    } else if (prop.motion === 'bob') {
      const motion = bobbingTransform(state.clock.elapsedTime, phase);
      group.position.y = prop.at[1] + motion.y;
      group.rotation.z = motion.roll;
      group.rotation.x = motion.pitch;
    }
  });

  return (
    <group ref={groupRef} position={prop.at} rotation={[0, prop.yaw ?? 0, 0]} scale={prop.height / asset.height}>
      <primitive object={asset.model} />
    </group>
  );
}

function Water({ position, scale }: { position: Position; scale: Position }): JSX.Element {
  const meshRef = useRef<THREE.Mesh>(null);
  const baseRef = useRef<Float32Array | null>(null);
  const geometry = useMemo(() => new THREE.PlaneGeometry(1, 1, 26, 26), []);
  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const surface = mesh.geometry as THREE.BufferGeometry;
    const attribute = surface.attributes.position as THREE.BufferAttribute;
    baseRef.current ??= Float32Array.from(attribute.array);
    const base = baseRef.current;
    const time = state.clock.elapsedTime;
    for (let index = 0; index < attribute.count; index += 1) {
      const x = base[index * 3];
      const y = base[index * 3 + 1];
      const wave = Math.sin(x * 7.4 + time * 1.35) * 0.011 + Math.sin(y * 9.1 - time * 1.05) * 0.009;
      attribute.setZ(index, wave);
    }
    attribute.needsUpdate = true;
    surface.computeVertexNormals();
  });
  return (
    <mesh ref={meshRef} name="arena-water" geometry={geometry} position={position} rotation={[-Math.PI / 2, 0, 0]} scale={scale}>
      <meshStandardMaterial color="#2b4a5e" metalness={0.62} roughness={0.14} transparent opacity={0.94} envMapIntensity={1.2} />
    </mesh>
  );
}

function BladeField({
  kind,
  count,
  wind,
  color,
  height,
}: {
  kind: 'grass' | 'wheat';
  count: number;
  wind: number;
  color: string;
  height: number;
}): JSX.Element | null {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const points = useMemo(() => scatterField(count, kind === 'wheat' ? 9021 : 4471), [count, kind]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const geometry = useMemo(() => {
    const plane = new THREE.PlaneGeometry(0.085, height, 1, 2);
    plane.translate(0, height / 2, 0);
    return plane;
  }, [height]);
  const material = useMemo(
    () => new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.86, metalness: 0.02 }),
    [color],
  );

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const time = state.clock.elapsedTime;
    for (let index = 0; index < points.length; index += 1) {
      const point = points[index];
      const sway = windOffset(time, point.phase, 0.32 * wind, 1.7);
      dummy.position.set(point.x, point.y - 0.6, point.z);
      dummy.rotation.set(sway * 0.35, point.phase, sway);
      dummy.scale.setScalar(point.scale * (kind === 'wheat' ? 1.15 : 1));
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (count <= 0) return null;
  return (
    <instancedMesh ref={meshRef} name={`arena-${kind}`} args={[geometry, material, count]} castShadow={false} receiveShadow={false} />
  );
}

function Banner({ position, color, phase }: { position: Position; color: string; phase: number }): JSX.Element {
  const meshRef = useRef<THREE.Mesh>(null);
  const baseRef = useRef<Float32Array | null>(null);
  const geometry = useMemo(() => new THREE.PlaneGeometry(0.52, 1.15, 5, 7), []);
  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const cloth = mesh.geometry as THREE.BufferGeometry;
    const attribute = cloth.attributes.position as THREE.BufferAttribute;
    baseRef.current ??= Float32Array.from(attribute.array);
    const base = baseRef.current;
    const time = state.clock.elapsedTime;
    for (let index = 0; index < attribute.count; index += 1) {
      const x = base[index * 3];
      const y = base[index * 3 + 1];
      const grip = (y + 0.575) / 1.15;
      attribute.setZ(index, Math.sin(y * 5.2 + time * 2.4 + phase) * 0.09 * grip + Math.sin(x * 4.1 + time * 1.7) * 0.04 * grip);
    }
    attribute.needsUpdate = true;
    cloth.computeVertexNormals();
  });
  return (
    <mesh ref={meshRef} name="arena-banner" geometry={geometry} position={position} castShadow>
      <meshStandardMaterial color={color} side={THREE.DoubleSide} roughness={0.78} metalness={0.03} />
    </mesh>
  );
}

function Motes({ ambience, count }: { ambience: AmbienceId; count: number }): JSX.Element | null {
  const spec = MOTES_FOR[ambience];
  const pointsRef = useRef<THREE.Points>(null);
  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const random = mulberry32(5150);
    for (let index = 0; index < count; index += 1) {
      const angle = random() * Math.PI * 2;
      const radius = TERRAIN_FLAT_RADIUS + random() * (TERRAIN_OUTER_RADIUS - TERRAIN_FLAT_RADIUS);
      positions[index * 3] = Math.cos(angle) * radius;
      positions[index * 3 + 1] = 0.2 + random() * 4.2;
      positions[index * 3 + 2] = Math.sin(angle) * radius;
    }
    const buffer = new THREE.BufferGeometry();
    buffer.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return buffer;
  }, [count]);

  useFrame((state, delta) => {
    const points = pointsRef.current;
    if (!points) return;
    const cloud = points.geometry as THREE.BufferGeometry;
    const attribute = cloud.attributes.position as THREE.BufferAttribute;
    const time = state.clock.elapsedTime;
    for (let index = 0; index < attribute.count; index += 1) {
      const y = attribute.getY(index) + delta * spec.rise;
      attribute.setY(index, y > 4.6 ? 0.2 : y);
      attribute.setX(index, attribute.getX(index) + Math.sin(time * 0.6 + index) * delta * 0.12);
    }
    attribute.needsUpdate = true;
  });

  if (count <= 0) return null;
  return (
    <points ref={pointsRef} name="arena-motes" geometry={geometry}>
      <pointsMaterial
        color={spec.color}
        size={spec.size}
        sizeAttenuation
        transparent
        opacity={0.72}
        depthWrite={false}
      />
    </points>
  );
}

export function ArenaTerrain({ ambience }: { ambience: AmbienceId }): JSX.Element {
  const quality = qualityFor(useSettingsStore((state) => state.graphics));
  const wind = WIND_FOR[ambience];
  const kind = GROUND_FOR[ambience];
  const coast = ambience === 'coast';
  const aquatic = coast || ambience === 'obsidian';
  const blades = ambience === 'harvest' ? particleCount(quality.particles, 190) : particleCount(quality.particles, 210);
  const motes = particleCount(quality.particles, MOTES_FOR[ambience].base);

  return (
    <group name="arena-terrain">
      <ArenaHorizon ambience={ambience} quality={quality} />
      <Terrain kind={kind} />
      {coast ? <Surface asset="sand.glb" position={[0.1, -0.61, 0]} scale={[9.5, 0.74, 12]} /> : null}
      {aquatic ? <Water position={[16, -0.48, -0.5]} scale={[11, 0.44, 16]} /> : null}
      {PROPS[ambience].map((prop) => (
        <SceneryProp key={prop.model + prop.at.join(':')} prop={prop} wind={wind} />
      ))}
      {ambience === 'harvest' ? (
        <BladeField kind="wheat" count={blades} wind={wind} color="#c8a752" height={0.62} />
      ) : null}
      {ambience === 'meadow' || ambience === 'dawn' ? (
        <BladeField kind="grass" count={blades} wind={wind} color="#7d8f46" height={0.42} />
      ) : null}
      {ambience === 'ruins' || ambience === 'inferno' || ambience === 'storm' ? (
        <>
          <Banner position={[-4.9, 1.9, -5.4]} color="#8e2f28" phase={0.4} />
          <Banner position={[5.1, 1.8, -5.6]} color="#2b3a5c" phase={2.1} />
        </>
      ) : null}
      <Motes ambience={ambience} count={motes} />
    </group>
  );
}

function Surface({ asset, position, scale, tint }: { asset: string; position: Position; scale: Position; tint?: string }): JSX.Element {
  const { scene } = useGLTF(`/scenery/${asset}`);
  const surface = useMemo(() => {
    const model = scene.clone(true);
    model.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.receiveShadow = true;
      object.raycast = () => undefined;
      if (tint && object.material instanceof THREE.MeshStandardMaterial) {
        object.material = object.material.clone();
        object.material.color.set(tint);
      }
    });
    return model;
  }, [scene, tint]);
  return <primitive object={surface} position={position} scale={scale} />;
}
