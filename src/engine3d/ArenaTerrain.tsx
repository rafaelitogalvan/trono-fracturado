import { useLayoutEffect, useRef } from 'react';
import type { JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AmbienceId } from '../campaign/ambience';

type Point = [number, number, number];

const GROUND: Record<AmbienceId, string> = {
  dawn: '#655b4b', obsidian: '#2d3342', storm: '#39434a', ruins: '#656056',
  inferno: '#43261e', meadow: '#60813c', harvest: '#8a683b', coast: '#b49c71',
};

function Meadow(): JSX.Element {
  const trees: Point[] = [[-7, -.6, -4], [-9, -.6, -8], [6, -.6, -8], [10, -.6, -9], [-7, -.6, 4]];
  return (
    <group name="pradera">
      {trees.map(([x, y, z]) => (
        <group key={x + ':' + z} position={[x, y, z]}>
          <mesh position={[0, .78, 0]} castShadow>
            <cylinderGeometry args={[.14, .23, 1.6, 7]} />
            <meshStandardMaterial color="#544630" />
          </mesh>
          <mesh position={[0, 1.87, 0]} scale={[1.02, 1.2, 1.02]} castShadow>
            <icosahedronGeometry args={[1, 1]} />
            <meshStandardMaterial color={x < 0 ? '#405a2b' : '#567338'} flatShading />
          </mesh>
        </group>
      ))}
      <mesh position={[0, -.85, -12]} scale={[8, 2.1, 2.7]}>
        <sphereGeometry args={[1, 20, 10]} />
        <meshStandardMaterial color="#768e52" roughness={1} />
      </mesh>
      {[-4.7, -2.35, 0, 2.35, 4.7].map((x) => (
        <mesh key={x} position={[x, -.16, -6.1]} scale={[.15, .93, .15]} castShadow>
          <boxGeometry />
          <meshStandardMaterial color="#695339" roughness={1} />
        </mesh>
      ))}
      {[-.2, .15].map((y) => (
        <mesh key={y} position={[0, y, -6.1]} scale={[9.5, .12, .13]} castShadow>
          <boxGeometry />
          <meshStandardMaterial color="#806748" roughness={1} />
        </mesh>
      ))}
      <Grass />
    </group>
  );
}

function Grass(): JSX.Element {
  const blades = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const instances = blades.current;
    if (!instances) return;
    const transform = new THREE.Object3D();
    for (let index = 0; index < instances.count; index += 1) {
      const angle = index * 2.399963;
      const radius = 6.3 + (index % 29) * 0.16;
      transform.position.set(Math.cos(angle) * radius, -.43, Math.sin(angle) * radius);
      transform.rotation.set((index % 5 - 2) * .13, angle, .18);
      transform.scale.setScalar(.7 + (index % 9) * .065);
      transform.updateMatrix();
      instances.setMatrixAt(index, transform.matrix);
    }
    instances.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={blades} args={[undefined, undefined, 220]} frustumCulled={false}>
      <coneGeometry args={[.045, .33, 3]} />
      <meshStandardMaterial color="#a1ae61" roughness={1} />
    </instancedMesh>
  );
}

function Harvest(): JSX.Element {
  const crop = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const instances = crop.current;
    if (!instances) return;
    const stalk = new THREE.Object3D();
    for (let i = 0; i < instances.count; i += 1) {
      const row = Math.floor(i / 40);
      const x = (row < 4 ? -1 : 1) * (5.4 + (row % 4) * .36);
      const z = (i % 40) * .28 - 5.5;
      const height = .43 + (i % 7) * .035;
      stalk.position.set(x + Math.sin(i * 8.3) * .085, -.62 + height / 2, z);
      stalk.rotation.z = Math.sin(i * 2.7) * .17;
      stalk.scale.set(1, height, 1);
      stalk.updateMatrix();
      instances.setMatrixAt(i, stalk.matrix);
    }
    instances.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <group name="sembrados">
      <instancedMesh ref={crop} args={[undefined, undefined, 320]} frustumCulled={false}>
        <coneGeometry args={[.085, 1, 4]} />
        <meshStandardMaterial color="#c5a34a" roughness={.88} />
      </instancedMesh>
      {[[6, -5.8], [-6, 5.7], [7.2, 5.8]].map(([x, z]) => (
        <mesh key={x + ':' + z} position={[x, -.28, z]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[.38, .38, .62, 10]} />
          <meshStandardMaterial color="#ad8743" roughness={1} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function Shore(): JSX.Element {
  const waves = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (waves.current) waves.current.position.x = Math.sin(clock.elapsedTime * .65) * .24;
  });
  return (
    <group name="costa">
      <mesh position={[14, -.56, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[15.5, 40]} />
        <meshStandardMaterial color="#397b8a" roughness={.42} metalness={.12} />
      </mesh>
      <group ref={waves}>
        {[6.7, 7.2, 8.4].map((x, i) => (
          <mesh key={x} position={[x, -.55, -0.25 + i]} scale={[.15, .012, 17 - i * 2]}>
            <boxGeometry />
            <meshStandardMaterial color={i === 0 ? '#d8ded0' : '#75aaa8'} roughness={.82} />
          </mesh>
        ))}
      </group>
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} position={[6 + i * .27, -.29, -5.4]} scale={[.255, .12, 1.35]} castShadow receiveShadow>
          <boxGeometry />
          <meshStandardMaterial color={i % 2 ? '#654c38' : '#725541'} roughness={1} />
        </mesh>
      ))}
      {[[5.65, 4.8], [6, 2.6], [-5.65, -5.7]].map(([x, z], i) => (
        <mesh key={x} position={[x, -.53, z]} scale={[.6, .28 + i * .1, .43]} castShadow receiveShadow>
          <dodecahedronGeometry />
          <meshStandardMaterial color="#74766d" roughness={1} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function HistoricBackdrop({ ambience }: { ambience: AmbienceId }): JSX.Element {
  if (ambience === 'obsidian') {
    return (
      <group name="desfiladero">
        <mesh position={[0, -.55, -7.25]} scale={[4.4, .17, 4.4]} receiveShadow>
          <boxGeometry />
          <meshStandardMaterial color="#4d4952" roughness={.92} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 7.2, -.04, -7]} scale={[2.5, 3.2, 4.3]}>
            <dodecahedronGeometry />
            <meshStandardMaterial color="#303440" roughness={1} flatShading />
          </mesh>
        ))}
      </group>
    );
  }

  const columns = ambience === 'ruins' ? [-7, -4.6, -2.2, 2.2, 4.6, 7] : [-6.8, 6.8];
  const stone = ambience === 'inferno' ? '#54403a' : ambience === 'storm' ? '#45494b' : '#776e60';
  return (
    <group name={`entorno-${ambience}`}>
      {columns.map((x, i) => (
        <group key={x} position={[x, -.6, -6.4]}>
          <mesh position={[0, .16, 0]} scale={[1.04, .32, 1.04]} castShadow receiveShadow>
            <boxGeometry />
            <meshStandardMaterial color={stone} roughness={.95} />
          </mesh>
          <mesh position={[0, .86 + i % 2 * .47, 0]} rotation={[0, 0, i % 2 ? 0 : .085]} castShadow>
            <cylinderGeometry args={[.37, .43, 1.7 + i % 2 * .95, 9]} />
            <meshStandardMaterial color={stone} roughness={.95} />
          </mesh>
        </group>
      ))}
      {ambience === 'inferno' ? (
        <mesh position={[0, .45, -7.2]} scale={[2.8, 2.1, .64]} castShadow receiveShadow>
          <boxGeometry />
          <meshStandardMaterial color="#5d3b2e" roughness={.9} />
        </mesh>
      ) : null}
    </group>
  );
}

export function ArenaTerrain({ ambience }: { ambience: AmbienceId }): JSX.Element {
  return (
    <group name="arena-terrain">
      <mesh position={[0, -.63, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[44, 44]} />
        <meshStandardMaterial color={GROUND[ambience]} roughness={1} />
      </mesh>
      {ambience === 'meadow' ? <Meadow /> : ambience === 'harvest' ? <Harvest /> :
        ambience === 'coast' ? <Shore /> : <HistoricBackdrop ambience={ambience} />}
    </group>
  );
}
