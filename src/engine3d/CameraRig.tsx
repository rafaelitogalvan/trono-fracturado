import { useMemo, useRef } from 'react';
import type { JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { cameraDirective } from '../animation/cameraDirective';
import { useGameStore } from '../store/useGameStore';
import { CAMERA_PRESETS, framingScale } from './cameraPresets';

interface OrbitLike {
  enabled: boolean;
}

export function CameraRig(): JSX.Element {
  const cameraMode = useGameStore((state) => state.cameraMode);
  const base = useRef(new THREE.Vector3(...CAMERA_PRESETS.tactical.position));
  const target = useRef(new THREE.Vector3(...CAMERA_PRESETS.tactical.target));
  const shotActive = useRef(false);
  const scratchPosition = useMemo(() => new THREE.Vector3(), []);
  const scratchTarget = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, delta) => {
    const camera = state.camera;
    const controls = state.controls as OrbitLike | null;
    const step = Math.min(delta, 0.1);
    cameraDirective.tick(delta, state.clock.elapsedTime);
    const shot = cameraDirective.shot;

    if (controls) controls.enabled = shot === null;

    if (shot) {
      if (!shotActive.current) {
        base.current.copy(camera.position);
        scratchTarget.set(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position);
        target.current.copy(scratchTarget);
        shotActive.current = true;
      }
      const damping = 1 - Math.exp(-shot.damping * step);
      base.current.lerp(shot.position, damping);
      target.current.lerp(shot.target, damping);
      applyFov(camera, shot.fov, damping);
      camera.position.copy(base.current).add(cameraDirective.shakeOffset);
      camera.lookAt(target.current);
      return;
    }

    if (shotActive.current) {
      shotActive.current = false;
      if (cameraMode === 'orbital') return;
    }

    if (cameraMode === 'orbital') {
      return;
    }

    const preset = CAMERA_PRESETS[cameraMode];
    const damping = 1 - Math.exp(-4.2 * step);
    const aspect = camera instanceof THREE.PerspectiveCamera ? camera.aspect : 1.6;
    const scale = framingScale(preset, aspect);
    scratchTarget.set(preset.target[0], preset.target[1], preset.target[2]);
    scratchPosition
      .set(preset.position[0], preset.position[1], preset.position[2])
      .sub(scratchTarget)
      .multiplyScalar(scale)
      .add(scratchTarget);
    base.current.lerp(scratchPosition, damping);
    target.current.lerp(scratchTarget, damping);
    applyFov(camera, preset.fov, damping);
    camera.position.copy(base.current).add(cameraDirective.shakeOffset);
    camera.lookAt(target.current);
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

function applyFov(camera: THREE.Camera, fov: number, damping: number): void {
  if (!(camera instanceof THREE.PerspectiveCamera)) return;
  const next = camera.fov + (fov - camera.fov) * damping;
  if (Math.abs(next - camera.fov) > 0.001) {
    camera.fov = next;
    camera.updateProjectionMatrix();
  }
}
