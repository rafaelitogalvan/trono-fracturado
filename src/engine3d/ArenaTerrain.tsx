import { useMemo } from 'react';
import type { JSX } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AmbienceId } from '../campaign/ambience';

type Position = [number, number, number];
type Prop = { model: string; at: Position; height: number; yaw?: number };

const at = (model: string, x: number, z: number, height: number, yaw = 0, y = -.6): Prop =>
  ({ model, at: [x, y, z], height, yaw });

const ROCKS = [at('rock', -6, -5.7, .7, -.2), at('rock', 6.1, 4.7, .65, .9)];
const PROPS: Record<AmbienceId, Prop[]> = {
  meadow: [
    at('oak', -6, -5, 3.1), at('oak', 7, -7.5, 3.6, 1.3), at('oak', -9, 5.6, 3, .8),
    at('grass-patch', -5.7, 3.3, .28), at('grass-patch', 4.9, -5.1, .22, 1),
    at('fence', -3.8, -6, .82), at('fence', 0, -6, .82), at('fence', 3.8, -6, .82),
    at('well', 6.15, 2.9, 1.35, -.6),
  ],
  harvest: [
    at('mill', -7.5, -6.7, 5.4, .2), at('inn', 6.4, -7.3, 3.2, -.35),
    at('hay', -5.1, 2.4, .62), at('hay', -5.9, 3.4, .83, .4),
    at('hay', 5.4, -1.4, .68, .6), at('hay', 5.3, 3.6, .66),
    at('fence', -5.7, -1, .76, Math.PI / 2), at('fence', 5.6, 1.7, .76, Math.PI / 2),
  ],
  coast: [
    at('dock', 6.3, -4, .9, Math.PI / 2, -.8), at('ship', 9.3, -6.8, 3.7, -.4, -.75),
    at('rowboat', 7.3, 4, .7, .65, -.83), at('shore', 4.7, 5.2, .76, -.5),
    at('shore', -6, -4.7, .85), at('palm', -6.3, -5.5, 3.2, -.4),
  ],
  dawn: [at('fort', -6.8, -6.3, 4.1), at('inn', 6.6, -7, 3.4, -.4), at('well', 5.8, 4.8, 1.2), ...ROCKS],
  obsidian: [at('fort', 6.4, -6.1, 3.9), at('dock', -.3, -6.5, 1.1, Math.PI / 2, -1),
    at('pine', -6.3, -8, 3.7), at('rock', -6, -4.6, 1.7), at('rock', 6, 4.4, 1.1, .75)],
  storm: [at('pine', -6, -5.7, 4), at('pine', 7.8, -7.3, 4.5, 1.1),
    at('pine', -7, 4.5, 3.6), at('rock', 6, 4, 1.5), at('rock', -6.4, -3.3, 1.9, -.6)],
  ruins: [at('fort', -6.7, -6, 2.8, -.6), at('fort', 6.4, -6.6, 2.2, .7),
    at('well', -6, 4.6, .9), at('rock', 6.3, 4.1, 1.05, -.3)],
  inferno: [at('fort', 0, -8.3, 5.7), at('fort', -7, -6.4, 4.7, -.6),
    at('fort', 7, -6.7, 4.7, .6), at('rock', -5.7, 4.6, .85), at('rock', 6.2, 4.8, .65)],
};

function SceneryProp({ prop }: { prop: Prop }): JSX.Element {
  const { scene } = useGLTF(`/scenery/${prop.model}.glb`);
  const asset = useMemo(() => {
    const model = scene.clone(true);
    const bounds = new THREE.Box3().setFromObject(model);
    const center = bounds.getCenter(new THREE.Vector3());
    const height = Math.max(.001, bounds.max.y - bounds.min.y);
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
  useFrame((_, delta) => {
    if (asset.blades) asset.blades.rotateZ(delta * .38);
  });
  return (
    <group position={prop.at} rotation={[0, prop.yaw ?? 0, 0]} scale={prop.height / asset.height}>
      <primitive object={asset.model} />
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

const TINTS: Partial<Record<AmbienceId, string>> = {
  dawn: '#b7a78c', harvest: '#c8ae79', storm: '#7c8b92', ruins: '#aca597',
  inferno: '#754838', obsidian: '#7a8599',
};

export function ArenaTerrain({ ambience }: { ambience: AmbienceId }): JSX.Element {
  const coast = ambience === 'coast';
  return (
    <group name="arena-terrain">
      <Surface asset="grass.gltf" position={[0, -.65, 0]} scale={[16, .42, 16]} tint={TINTS[ambience]} />
      {coast ? <>
        <Surface asset="sand.glb" position={[.1, -.61, 0]} scale={[9.5, .74, 12]} />
        <Surface asset="water.gltf" position={[16, -.48, -.5]} scale={[11, .44, 16]} />
      </> : null}
      {ambience === 'obsidian' ? <Surface asset="water.gltf" position={[15, -.81, -.4]} scale={[11, .44, 16]} /> : null}
      {PROPS[ambience].map((prop) => <SceneryProp key={prop.model + prop.at.join(':')} prop={prop} />)}
    </group>
  );
}
