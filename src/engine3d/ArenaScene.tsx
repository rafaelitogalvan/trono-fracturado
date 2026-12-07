import type { JSX } from 'react';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import { BlendFunction, KernelSize } from 'postprocessing';
import * as THREE from 'three';
import { useGameStore } from '../store/useGameStore';
import { Board3D } from './Board3D';
import { CameraRig } from './CameraRig';
import { CAMERA_PRESETS } from './cameraPresets';

function Lighting(): JSX.Element {
  return (
    <group name="lighting">
      <hemisphereLight args={['#7286c9', '#120d16', 0.72]} />
      <directionalLight
        castShadow
        position={[5.4, 9.6, 6.2]}
        intensity={2.6}
        color="#fff1d4"
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.022}
        shadow-camera-near={0.5}
        shadow-camera-far={32}
        shadow-camera-left={-7.5}
        shadow-camera-right={7.5}
        shadow-camera-top={7.5}
        shadow-camera-bottom={-7.5}
      />
      <directionalLight position={[-6.4, 4.6, -7.2]} intensity={0.85} color="#6f7dff" />
      <directionalLight position={[0.4, 2.2, 8.6]} intensity={0.42} color="#ffb37a" />
    </group>
  );
}

export function ArenaScene(): JSX.Element {
  const cameraMode = useGameStore((state) => state.cameraMode);
  const preset = CAMERA_PRESETS[cameraMode];

  return (
    <div className="arena-canvas">
      <Canvas
        shadows="soft"
        dpr={[1, 2]}
        camera={{ position: preset.position, fov: preset.fov, near: 0.1, far: 60 }}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.1,
        }}
      >
        <color attach="background" args={['#08060c']} />
        <fogExp2 attach="fog" args={['#08060c', 0.028]} />
        <Lighting />
        <Board3D />
        <CameraRig />
        <EffectComposer multisampling={4}>
          <Bloom
            intensity={0.72}
            luminanceThreshold={0.82}
            luminanceSmoothing={0.22}
            mipmapBlur
            kernelSize={KernelSize.LARGE}
            blendFunction={BlendFunction.ADD}
          />
          <Vignette offset={0.26} darkness={0.82} eskil={false} />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
