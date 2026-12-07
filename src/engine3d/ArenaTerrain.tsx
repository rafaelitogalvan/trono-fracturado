import { useLayoutEffect, useMemo, useRef } from 'react';
import type { JSX } from 'react';
import { Environment, Lightformer, useGLTF, useTexture } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AmbienceId } from '../campaign/ambience';
import { useGraphicsQuality, useIsMobileViewport } from '../settings/useGraphicsQuality';
import { useSettingsStore } from '../store/useSettingsStore';
import { grassTuftCount } from './terrainProfile';
import {
  TERRAIN_FLAT_RADIUS,
  TERRAIN_OUTER_RADIUS,
  TERRAIN_SEGMENTS,
  mulberry32,
  particleCount,
  scatterField,
  terrainHeight,
} from './terrainProfile';

type Position = [number, number, number];

type GroundKey = 'grass' | 'sand' | 'mud' | 'brick';

const GROUND_ASSET: Record<GroundKey, string> = {
  grass: 'aerial_grass_rock',
  sand: 'coast_sand_rocks_02',
  mud: 'brown_mud_leaves_01',
  brick: 'castle_brick_02_red',
};

const GROUND_FOR: Record<AmbienceId, GroundKey> = {
  meadow: 'grass',
  harvest: 'mud',
  coast: 'sand',
  dawn: 'grass',
  obsidian: 'brick',
  storm: 'brick',
  ruins: 'brick',
  inferno: 'brick',
};

const GRASS_AMBIENCES: ReadonlySet<AmbienceId> = new Set<AmbienceId>(['meadow', 'dawn', 'harvest']);

const WIND_FOR: Record<AmbienceId, number> = {
  meadow: 1.1, harvest: 1.35, coast: 1.6, dawn: 1.0, obsidian: 0.8, storm: 2.1, ruins: 0.7, inferno: 1.2,
};

const HDRI_DAY = '/hdri/kloofendal_48d_partly_cloudy_puresky_1k.hdr';
const HDRI_NIGHT = '/hdri/dikhololo_night_1k.hdr';

const NIGHT_AMBIENCES: ReadonlySet<AmbienceId> = new Set<AmbienceId>(['storm', 'obsidian', 'inferno', 'ruins']);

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

const GRASS_URL = '/scenery/grass_medium_01.glb';

const WIND_SHADER_KEY = 'arena-grass-wind-v1';

function useGroundMaterial(kind: GroundKey): THREE.MeshStandardMaterial {
  const id = GROUND_ASSET[kind];
  const diff = useTexture(`/textures/${id}_diff_512.jpg`);
  const nor = useTexture(`/textures/${id}_nor_gl_512.jpg`);
  const rough = useTexture(`/textures/${id}_rough_512.jpg`);
  return useMemo(() => {
    const albedo = diff.clone();
    albedo.colorSpace = THREE.SRGBColorSpace;
    const normal = nor.clone();
    normal.colorSpace = THREE.NoColorSpace;
    const roughness = rough.clone();
    roughness.colorSpace = THREE.NoColorSpace;
    for (const texture of [albedo, normal, roughness]) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(kind === 'brick' ? 7 : 9, kind === 'brick' ? 7 : 9);
      texture.anisotropy = 8;
      texture.needsUpdate = true;
    }
    return new THREE.MeshStandardMaterial({
      map: albedo,
      normalMap: normal,
      roughnessMap: roughness,
      roughness: kind === 'sand' ? 0.86 : 0.95,
      metalness: 0.03,
      normalScale: new THREE.Vector2(kind === 'sand' ? 0.7 : 1, kind === 'sand' ? 0.7 : 1),
    });
  }, [diff, nor, rough, kind]);
}

function Terrain({ kind }: { kind: GroundKey }): JSX.Element {
  const geometry = useMemo(() => {
    const plane = new THREE.PlaneGeometry(34, 34, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS);
    plane.rotateX(-Math.PI / 2);
    const position = plane.attributes.position as THREE.BufferAttribute;
    for (let index = 0; index < position.count; index += 1) {
      position.setY(index, terrainHeight(position.getX(index), position.getZ(index)));
    }
    position.needsUpdate = true;
    plane.computeVertexNormals();
    return plane;
  }, []);
  const material = useGroundMaterial(kind);
  return <mesh name="arena-ground" geometry={geometry} material={material} position={[0, -0.62, 0]} receiveShadow />;
}

const ENVIRONMENT_RESOLUTION = 128;
const MOBILE_ENVIRONMENT_RESOLUTION = 64;

function ArenaSky({ ambience }: { ambience: AmbienceId }): JSX.Element {
  const mobile = useIsMobileViewport();
  if (mobile) {
    return (
      <Environment resolution={MOBILE_ENVIRONMENT_RESOLUTION} frames={1} environmentIntensity={0.55} background={false}>
        <Lightformer intensity={1.6} position={[0, 6, 4]} scale={[10, 10, 1]} color="#ffe8c8" />
        <Lightformer intensity={0.7} position={[-6, 3, -5]} scale={[8, 8, 1]} color="#8ab4f8" />
        <Lightformer intensity={0.4} position={[6, 2, -6]} scale={[8, 8, 1]} color="#ff8c3b" />
      </Environment>
    );
  }
  const file = NIGHT_AMBIENCES.has(ambience) ? HDRI_NIGHT : HDRI_DAY;
  return (
    <Environment
      files={file}
      background
      resolution={ENVIRONMENT_RESOLUTION}
      backgroundBlurriness={0.2}
      backgroundIntensity={ambience === 'inferno' ? 0.55 : 0.85}
      environmentIntensity={ambience === 'inferno' ? 0.7 : 1}
    />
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
      attribute.setZ(index, Math.sin(x * 7.4 + time * 1.35) * 0.011 + Math.sin(y * 9.1 - time * 1.05) * 0.009);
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

function GrassTufts({ count, wind }: { count: number; wind: number }): JSX.Element | null {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const { scene } = useGLTF(GRASS_URL);
  const windUniform = useRef<{ value: number } | null>(null);

  const tuft = useMemo(() => {
    const source = { geometry: null as THREE.BufferGeometry | null, material: null as THREE.MeshStandardMaterial | null };
    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh) || source.geometry) return;
      source.geometry = child.geometry.clone();
      source.material = (child.material as THREE.MeshStandardMaterial).clone();
    });
    if (!source.geometry || !source.material) return null;
    const material = source.material;
    material.transparent = false;
    material.alphaTest = 0.35;
    material.depthWrite = true;
    material.side = THREE.DoubleSide;
    material.roughness = 0.86;
    material.metalness = 0.02;
    const uTime = { value: 0 };
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uTime;
      shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 instanceOrigin = instanceMatrix[3].xyz;
        float phase = instanceOrigin.x * 0.7 + instanceOrigin.z * 0.9;
        float sway = sin(uTime * 1.6 + phase) * 0.16 + sin(uTime * 2.7 + phase * 1.6) * 0.05;
        float lift = max(position.y, 0.0);
        transformed.x += sway * lift;
        transformed.z += sway * 0.55 * lift;`,
      );
    };
    material.customProgramCacheKey = () => WIND_SHADER_KEY;
    return { geometry: source.geometry, material, uTime };
  }, [scene]);

  const placements = useMemo(
    () => scatterField(count, 6151, TERRAIN_FLAT_RADIUS + 0.2, TERRAIN_OUTER_RADIUS * 0.88),
    [count],
  );

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh || !tuft) return;
    windUniform.current = tuft.uTime;
    const dummy = new THREE.Object3D();
    for (let index = 0; index < placements.length; index += 1) {
      const point = placements[index];
      dummy.position.set(point.x, point.y - 0.62, point.z);
      dummy.rotation.set(0, point.phase, 0);
      dummy.scale.setScalar(0.55 + point.scale * 0.5);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [placements, tuft]);

  useFrame((state) => {
    const uTime = windUniform.current;
    if (uTime) uTime.value = state.clock.elapsedTime * wind;
  });

  if (!tuft || count <= 0) return null;
  return (
    <instancedMesh
      ref={meshRef}
      name="arena-grass"
      args={[tuft.geometry, tuft.material, count]}
      castShadow={false}
      receiveShadow
    />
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
    const attribute = (points.geometry as THREE.BufferGeometry).attributes.position as THREE.BufferAttribute;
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
      <pointsMaterial color={spec.color} size={spec.size} sizeAttenuation transparent opacity={0.72} depthWrite={false} />
    </points>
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

export function ArenaTerrain({ ambience }: { ambience: AmbienceId }): JSX.Element {
  const preset = useSettingsStore((state) => state.graphics);
  const quality = useGraphicsQuality();
  const wind = WIND_FOR[ambience];
  const kind = GROUND_FOR[ambience];
  const coast = ambience === 'coast';
  const aquatic = coast || ambience === 'obsidian';
  const tufts = GRASS_AMBIENCES.has(ambience) ? grassTuftCount(preset) : 0;
  const motes = particleCount(quality.particles, MOTES_FOR[ambience].base);

  return (
    <group name="arena-terrain">
      <ArenaSky ambience={ambience} />
      <Terrain key={kind} kind={kind} />
      {coast ? <Surface asset="sand.glb" position={[0.1, -0.61, 0]} scale={[9.5, 0.74, 12]} /> : null}
      {aquatic ? <Water position={[16, -0.48, -0.5]} scale={[11, 0.44, 16]} /> : null}
      {tufts > 0 ? <GrassTufts count={tufts} wind={wind} /> : null}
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
