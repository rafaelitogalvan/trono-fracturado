import type { JSX } from 'react';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import { BlendFunction, KernelSize } from 'postprocessing';
import * as THREE from 'three';
import { getAmbience } from '../campaign/ambience';
import { useGameStore } from '../store/useGameStore';
import { Atmosphere } from './Atmosphere';
import { Board3D } from './Board3D';
import { CameraRig } from './CameraRig';
import { CAMERA_PRESETS } from './cameraPresets';
import { AmbienceWeather } from './Weather';

const INITIAL_BACKGROUND = '#150f14';
const INITIAL_FOG = '#241a1c';
const INITIAL_FOG_DENSITY = 0.02;

export function ArenaScene(): JSX.Element {
  const cameraMode = useGameStore((state) => state.cameraMode);
  const ambience = getAmbience(useGameStore((state) => state.ambience));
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
          toneMappingExposure: ambience.exposure,
        }}
      >
        <color attach="background" args={[INITIAL_BACKGROUND]} />
        <fogExp2 attach="fog" args={[INITIAL_FOG, INITIAL_FOG_DENSITY]} />
        <Atmosphere />
        <Board3D />
        <AmbienceWeather />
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
