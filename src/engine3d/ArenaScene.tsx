import { useEffect } from 'react';
import type { JSX } from 'react';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import { BlendFunction, KernelSize } from 'postprocessing';
import * as THREE from 'three';
import { getAmbience } from '../campaign/ambience';
import { qualityFor } from '../settings/preferences';
import { useGameStore } from '../store/useGameStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { BattleLoadingOverlay } from '../ui/BattleLoadingOverlay';
import { Atmosphere } from './Atmosphere';
import { Board3D } from './Board3D';
import { CameraRig } from './CameraRig';
import { CAMERA_PRESETS } from './cameraPresets';
import { AmbienceWeather } from './Weather';
import { preloadBattleModels } from './models/modelPreload';
import { useModelPreloadState } from './models/useModelAvailability';

const INITIAL_BACKGROUND = '#150f14';
const INITIAL_FOG = '#241a1c';
const INITIAL_FOG_DENSITY = 0.02;

export function ArenaScene(): JSX.Element {
  const cameraMode = useGameStore((state) => state.cameraMode);
  const ambience = getAmbience(useGameStore((state) => state.ambience));
  const preset = CAMERA_PRESETS[cameraMode];
  const quality = qualityFor(useSettingsStore((state) => state.graphics));
  const preload = useModelPreloadState();

  useEffect(() => {
    void preloadBattleModels();
  }, []);

  return (
    <div className="arena-canvas">
      <Canvas
        shadows={quality.shadows ? 'soft' : false}
        dpr={quality.dpr}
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
        {preload.ready ? <Board3D /> : null}
        <AmbienceWeather quality={quality.particles} />
        <CameraRig />
        {quality.bloom || quality.vignette ? (
          <EffectComposer multisampling={quality.bloom ? 4 : 0}>
            {quality.bloom ? (
              <Bloom
                intensity={quality.bloomIntensity * 0.72}
                luminanceThreshold={1.3}
                luminanceSmoothing={0.18}
                mipmapBlur
                kernelSize={KernelSize.LARGE}
                blendFunction={BlendFunction.ADD}
              />
            ) : null}
            {quality.vignette ? <Vignette offset={0.24} darkness={0.72} eskil={false} /> : null}
          </EffectComposer>
        ) : null}
      </Canvas>
      <BattleLoadingOverlay
        progress={preload.progress}
        ready={preload.ready}
        loaded={preload.loaded}
        total={preload.total}
      />
    </div>
  );
}
