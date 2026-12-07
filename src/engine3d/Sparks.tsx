import { useRef } from 'react';
import type { JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GEO } from './geometry';
import { getArenaMaterials } from './materials';

const COUNT = 220;

interface SparkSeed {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
}

const BRAZIER_POSITIONS: [number, number, number][] = [
  [-4.88, 1.78, -4.88],
  [4.88, 1.78, -4.88],
  [-4.88, 1.78, 4.88],
  [4.88, 1.78, 4.88],
];

function createRandom(): () => number {
  let state = 12345;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function respawn(spark: SparkSeed, random: () => number): void {
  const origin = BRAZIER_POSITIONS[Math.floor(random() * BRAZIER_POSITIONS.length)];
  spark.position.set(
    origin[0] + (random() - 0.5) * 0.24,
    origin[1] + random() * 0.2,
    origin[2] + (random() - 0.5) * 0.24,
  );
  spark.velocity.set((random() - 0.5) * 0.22, 0.42 + random() * 0.55, (random() - 0.5) * 0.22);
  spark.maxLife = 1.4 + random() * 2.1;
  spark.life = spark.maxLife;
}

function createSparks(random: () => number): SparkSeed[] {
  const items: SparkSeed[] = [];
  for (let index = 0; index < COUNT; index += 1) {
    const spark: SparkSeed = {
      position: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      life: 0,
      maxLife: 1,
    };
    respawn(spark, random);
    spark.life = random() * spark.maxLife;
    items.push(spark);
  }
  return items;
}

export function Sparks({ quality = 1 }: { quality?: number } = {}): JSX.Element {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dutyRef = useRef<{ random: () => number; sparks: SparkSeed[]; dummy: THREE.Object3D } | null>(null);
  const materials = getArenaMaterials();

  if (dutyRef.current === null) {
    const random = createRandom();
    dutyRef.current = {
      random,
      sparks: createSparks(random).slice(0, Math.max(24, Math.round(220 * Math.min(1, Math.max(0.15, quality))))),
      dummy: new THREE.Object3D(),
    };
  }

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    const duty = dutyRef.current;
    if (!mesh || !duty) return;
    const step = Math.min(delta, 0.05);
    const { sparks, dummy, random } = duty;
    for (let index = 0; index < sparks.length; index += 1) {
      const spark = sparks[index];
      spark.life -= step;
      if (spark.life <= 0) respawn(spark, random);
      spark.velocity.y -= 0.12 * step;
      spark.position.addScaledVector(spark.velocity, step);
      spark.position.x += Math.sin(spark.position.y * 3.1 + index) * 0.0016;
      const progress = 1 - spark.life / spark.maxLife;
      const scale = (0.055 + progress * 0.02) * (1 - progress * 0.55);
      dummy.position.copy(spark.position);
      dummy.rotation.set(progress * 6, progress * 8, 0);
      dummy.scale.setScalar(Math.max(scale, 0.0001));
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[GEO.octahedron, materials.ember, COUNT]}
      frustumCulled={false}
      renderOrder={2}
    />
  );
}
