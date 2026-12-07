import { useMemo, useRef } from 'react';
import type { JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GEO } from './geometry';
import { getArenaMaterials, getFactionMaterials } from './materials';

interface TorchProps {
  position: [number, number, number];
  seed: number;
  intensity?: number;
  color?: string;
}

export function Torch({ position, seed, intensity = 26, color = '#ff9a4d' }: TorchProps): JSX.Element {
  const lightRef = useRef<THREE.PointLight>(null);
  const flameRef = useRef<THREE.Sprite>(null);
  const haloRef = useRef<THREE.Sprite>(null);
  const materials = useMemo(() => getArenaMaterials(), []);
  const iron = useMemo(() => getFactionMaterials('ash').steelDark, []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const flicker =
      Math.sin(t * 11.3 + seed) * 0.5 + Math.sin(t * 17.7 + seed * 2.3) * 0.3 + Math.sin(t * 5.1 + seed * 0.7) * 0.2;
    const light = lightRef.current;
    if (light) {
      light.intensity = intensity * (0.84 + flicker * 0.16);
      light.position.set(Math.sin(t * 2.1 + seed) * 0.03, 0.06 + Math.sin(t * 3.7 + seed) * 0.02, 0);
    }
    const flame = flameRef.current;
    if (flame) {
      const stretch = 1 + Math.sin(t * 9.4 + seed) * 0.12 + flicker * 0.08;
      flame.scale.set(0.42 + flicker * 0.05, 0.66 * stretch, 1);
      flame.position.y = 0.5 + Math.sin(t * 6.2 + seed) * 0.02;
    }
    const halo = haloRef.current;
    if (halo) {
      halo.scale.setScalar(1.5 + flicker * 0.22);
    }
  });

  return (
    <group position={position}>
      <mesh geometry={GEO.cylinder} material={iron} position={[0, -0.2, 0]} scale={[0.1, 0.42, 0.1]} castShadow />
      <mesh geometry={GEO.torus} material={iron} position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.26, 0.26, 0.3]} castShadow />
      <mesh geometry={GEO.cylinderTaper} material={iron} position={[0, 0.16, 0]} scale={[0.34, 0.2, 0.34]} castShadow />
      <sprite ref={flameRef} position={[0, 0.5, 0]} scale={[0.42, 0.66, 1]}>
        <spriteMaterial
          map={materials.flame.map}
          color={new THREE.Color(color).multiplyScalar(2.4)}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
      <sprite ref={haloRef} position={[0, 0.5, 0]} scale={[1.5, 1.5, 1]}>
        <spriteMaterial
          map={materials.ember.map}
          color={new THREE.Color(color).multiplyScalar(1.1)}
          transparent
          opacity={0.55}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
      <pointLight ref={lightRef} color={color} intensity={intensity} distance={9} decay={2} position={[0, 0.6, 0]} />
    </group>
  );
}
