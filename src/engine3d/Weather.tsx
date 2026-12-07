import { useMemo, useRef } from 'react';
import type { JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getAmbience } from '../campaign/ambience';
import type { WeatherKind } from '../campaign/ambience';
import { useGameStore } from '../store/useGameStore';
import { GEO } from './geometry';

const AREA = 5.6;
const CEILING = 9.2;

const RAIN_COUNT = 620;
const EMBER_COUNT = 240;
const DUST_COUNT = 180;

function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

interface Mote {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  phase: number;
}

function createMotes(count: number, seed: number, spawn: (mote: Mote, random: () => number) => void): Mote[] {
  const random = createRandom(seed);
  const motes: Mote[] = [];
  for (let index = 0; index < count; index += 1) {
    const mote: Mote = {
      position: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      phase: random() * Math.PI * 2,
    };
    spawn(mote, random);
    motes.push(mote);
  }
  return motes;
}

interface FieldProps {
  kind: WeatherKind;
  color: string;
}

function Rain({ color }: { color: string }): JSX.Element {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dutyRef = useRef<{
    motes: Mote[];
    dummy: THREE.Object3D;
    random: () => number;
  } | null>(null);
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color),
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [color],
  );

  if (dutyRef.current === null) {
    const random = createRandom(20260714);
    dutyRef.current = {
      random,
      dummy: new THREE.Object3D(),
      motes: createMotes(RAIN_COUNT, 20260714, (mote, rand) => {
        mote.position.set((rand() - 0.5) * AREA * 2, rand() * CEILING, (rand() - 0.5) * AREA * 2);
        mote.velocity.set(-0.32 - rand() * 0.2, -7.4 - rand() * 3.6, 0.12);
      }),
    };
  }

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    const duty = dutyRef.current;
    if (!mesh || !duty) return;
    const step = Math.min(delta, 0.05);
    const { motes, dummy } = duty;
    for (let index = 0; index < motes.length; index += 1) {
      const mote = motes[index];
      mote.position.addScaledVector(mote.velocity, step);
      if (mote.position.y < -0.05) {
        mote.position.y = CEILING;
        mote.position.x = (duty.random() - 0.5) * AREA * 2;
        mote.position.z = (duty.random() - 0.5) * AREA * 2;
      }
      dummy.position.copy(mote.position);
      dummy.rotation.set(0.18, 0, 0.06);
      dummy.scale.set(0.013, 0.42, 0.013);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[GEO.box, material, RAIN_COUNT]}
      frustumCulled={false}
      renderOrder={1}
    />
  );
}

function Embers({ color }: { color: string }): JSX.Element {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dutyRef = useRef<{ motes: Mote[]; dummy: THREE.Object3D; random: () => number } | null>(null);
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(2.1),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [color],
  );

  if (dutyRef.current === null) {
    dutyRef.current = {
      random: createRandom(5150),
      dummy: new THREE.Object3D(),
      motes: createMotes(EMBER_COUNT, 5150, (mote, rand) => {
        mote.position.set((rand() - 0.5) * AREA * 2, rand() * 3.4, (rand() - 0.5) * AREA * 2);
        mote.velocity.set((rand() - 0.5) * 0.24, 0.5 + rand() * 0.9, (rand() - 0.5) * 0.24);
      }),
    };
  }

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    const duty = dutyRef.current;
    if (!mesh || !duty) return;
    const step = Math.min(delta, 0.05);
    const { motes, dummy, random } = duty;
    for (let index = 0; index < motes.length; index += 1) {
      const mote = motes[index];
      mote.phase += step * 2.4;
      mote.position.addScaledVector(mote.velocity, step);
      mote.position.x += Math.sin(mote.phase) * 0.0055;
      if (mote.position.y > CEILING) {
        mote.position.set((random() - 0.5) * AREA * 2, -0.1, (random() - 0.5) * AREA * 2);
        mote.velocity.set((random() - 0.5) * 0.24, 0.5 + random() * 0.9, (random() - 0.5) * 0.24);
      }
      const flicker = 0.6 + Math.sin(mote.phase * 1.7 + index) * 0.4;
      dummy.position.copy(mote.position);
      dummy.rotation.set(mote.phase, mote.phase * 0.6, 0);
      dummy.scale.setScalar(0.042 * flicker + 0.016);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[GEO.octahedron, material, EMBER_COUNT]}
      frustumCulled={false}
      renderOrder={2}
    />
  );
}

function Dust({ color }: { color: string }): JSX.Element {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dutyRef = useRef<{ motes: Mote[]; dummy: THREE.Object3D } | null>(null);
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color),
        transparent: true,
        opacity: 0.3,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [color],
  );

  if (dutyRef.current === null) {
    dutyRef.current = {
      dummy: new THREE.Object3D(),
      motes: createMotes(DUST_COUNT, 991, (mote, rand) => {
        mote.position.set((rand() - 0.5) * AREA * 2, 0.25 + rand() * 3.6, (rand() - 0.5) * AREA * 2);
        mote.velocity.set((rand() - 0.5) * 0.16, 0.04 + rand() * 0.08, (rand() - 0.5) * 0.16);
      }),
    };
  }

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    const duty = dutyRef.current;
    if (!mesh || !duty) return;
    const step = Math.min(delta, 0.05);
    const { motes, dummy } = duty;
    for (let index = 0; index < motes.length; index += 1) {
      const mote = motes[index];
      mote.phase += step * 0.7;
      mote.position.addScaledVector(mote.velocity, step);
      mote.position.x += Math.sin(mote.phase * 1.3 + index) * 0.0022;
      if (mote.position.y > 4.4) mote.position.y = 0.2;
      if (Math.abs(mote.position.x) > AREA) mote.position.x *= -0.96;
      if (Math.abs(mote.position.z) > AREA) mote.position.z *= -0.96;
      dummy.position.copy(mote.position);
      dummy.scale.setScalar(0.018 + Math.sin(mote.phase) * 0.006);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[GEO.sphere, material, DUST_COUNT]}
      frustumCulled={false}
      renderOrder={1}
    />
  );
}

export function Weather({ kind, color }: FieldProps): JSX.Element | null {
  if (kind === 'rain') return <Rain color={color} />;
  if (kind === 'embers') return <Embers color={color} />;
  if (kind === 'dust') return <Dust color={color} />;
  return null;
}

export function AmbienceWeather({ quality = 1 }: { quality?: number } = {}): JSX.Element | null {
  const ambienceId = useGameStore((state) => state.ambience);
  const ambience = getAmbience(ambienceId);
  if (ambience.weather === 'none') return null;
  if (quality <= 0.1) return null;
  return <Weather kind={ambience.weather} color={ambience.weatherColor} />;
}
