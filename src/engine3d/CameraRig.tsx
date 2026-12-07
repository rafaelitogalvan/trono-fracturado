import { useMemo, useRef } from 'react';
import type { JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { useGameStore } from '../store/useGameStore';
import { CAMERA_PRESETS } from './cameraPresets';

export function CameraRig(): JSX.Element {
  const cameraMode = useGameStore((state) => state.cameraMode);
  const preset = CAMERA_PRESETS[cameraMode];
  const lookAt = useRef(new THREE.Vector3(...preset.target));
  const scratchPosition = useMemo(() => new THREE.Vector3(), []);
  const scratchTarget = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, delta) => {
    if (cameraMode === 'orbital') return;
    const camera = state.camera;
    const damping = 1 - Math.exp(-4.2 * Math.min(delta, 0.1));
    scratchPosition.set(preset.position[0], preset.position[1], preset.position[2]);
    scratchTarget.set(preset.target[0], preset.target[1], preset.target[2]);
    camera.position.lerp(scratchPosition, damping);
    lookAt.current.lerp(scratchTarget, damping);
    camera.lookAt(lookAt.current);
    if (camera instanceof THREE.PerspectiveCamera) {
      const nextFov = camera.fov + (preset.fov - camera.fov) * damping;
      if (Math.abs(nextFov - camera.fov) > 0.001) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }
    }
  });

  if (cameraMode !== 'orbital') return <group />;

  return (
    <OrbitControls
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan={false}
      minDistance={5.5}
      maxDistance={15}
      minPolarAngle={0.28}
      maxPolarAngle={Math.PI / 2.25}
      target={[0, 0.1, 0.2]}
      autoRotate
      autoRotateSpeed={0.35}
    />
  );
}
