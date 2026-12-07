import { Suspense, useCallback, useEffect, useState } from 'react';
import type { JSX } from 'react';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import { BlendFunction, KernelSize } from 'postprocessing';
import * as THREE from 'three';
import { getAmbience } from '../campaign/ambience';
import { isOpenTerrain } from '../campaign/ambience';
import { useGraphicsQuality } from '../settings/useGraphicsQuality';
import { useGameStore } from '../store/useGameStore';
import { BattleLoadingOverlay } from '../ui/BattleLoadingOverlay';
import { Atmosphere } from './Atmosphere';
import { Board3D } from './Board3D';
import { CameraRig } from './CameraRig';
import { ArenaTerrain } from './ArenaTerrain';
import { CAMERA_PRESETS } from './cameraPresets';
import { AmbienceWeather } from './Weather';
import { preloadBattleModels } from './models/modelPreload';
import { useModelPreloadState } from './models/useModelAvailability';
import { Ktx2Bootstrap } from './Ktx2Bootstrap';
import { WebGLContextGuard } from './WebGLContextGuard';

export function ArenaScene(): JSX.Element {
  const cameraMode = useGameStore((state) => state.cameraMode);
  const ambience = getAmbience(useGameStore((state) => state.ambience));
  const outdoors = isOpenTerrain(ambience.id);
  const preset = CAMERA_PRESETS[cameraMode];
  const quality = useGraphicsQuality();
  const preload = useModelPreloadState();
  const [contextLost, setContextLost] = useState(false);
  const handleContext = useCallback((lost: boolean) => setContextLost(lost), []);

  useEffect(() => {
    void preloadBattleModels();
  }, []);

  return (
    <div className="arena-canvas">
      {contextLost ? (
        <div className="webgl-lost" role="alert">
          <p>La GPU del dispositivo liberó el contexto 3D.</p>
          <button type="button" onClick={() => window.location.reload()}>
            Recargar escena
          </button>
        </div>
      ) : null}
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
        <Ktx2Bootstrap />
        <color attach="background" args={[ambience.background]} />
        <fogExp2 attach="fog" args={[ambience.fog.color, ambience.fog.density * (outdoors ? 1.45 : 1)]} />
        <Atmosphere />
        <Suspense fallback={null}><ArenaTerrain ambience={ambience.id} /></Suspense>
        {preload.ready ? <Board3D /> : null}
        <WebGLContextGuard onChange={handleContext} />
        <AmbienceWeather quality={quality.particles} />
        <CameraRig />
        {quality.bloom || (quality.vignette && !outdoors) ? (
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
            {quality.vignette && !outdoors ? <Vignette offset={0.24} darkness={0.72} eskil={false} /> : null}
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
