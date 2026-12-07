import { useMemo, useRef } from 'react';
import type { JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getAmbience } from '../campaign/ambience';
import { qualityFor } from '../settings/preferences';
import { useGameStore } from '../store/useGameStore';
import { useSettingsStore } from '../store/useSettingsStore';

const DAMPING = 2.6;
const ARMOR_FILL = 0.78;

export function Atmosphere(): JSX.Element {
  const ambienceId = useGameStore((state) => state.ambience);
  const ambience = getAmbience(ambienceId);
  const quality = qualityFor(useSettingsStore((state) => state.graphics));
  const keyRef = useRef<THREE.DirectionalLight>(null);
  const rimRef = useRef<THREE.DirectionalLight>(null);
  const glowRef = useRef<THREE.DirectionalLight>(null);
  const fillRef = useRef<THREE.HemisphereLight>(null);

  const target = useMemo(
    () => ({
      background: new THREE.Color(ambience.background),
      fog: new THREE.Color(ambience.fog.color),
      fogDensity: ambience.fog.density * 0.8,
      key: new THREE.Color(ambience.key.color),
      keyIntensity: ambience.key.intensity * 1.18,
      keyPosition: new THREE.Vector3(
        ambience.key.position[0],
        ambience.key.position[1],
        ambience.key.position[2],
      ),
      fillSky: new THREE.Color(ambience.fill.sky),
      fillGround: new THREE.Color(ambience.fill.ground),
      fillIntensity: ambience.fill.intensity + 0.42,
      rim: new THREE.Color(ambience.rim.color),
      rimIntensity: ambience.rim.intensity * 1.2,
      glow: new THREE.Color(ambience.torch.color),
      glowIntensity: 0.3 + ambience.torch.intensity * 0.014,
      exposure: ambience.exposure * 1.06,
    }),
    [ambience],
  );

  useFrame((frame, delta) => {
    const { scene, gl } = frame;
    const blend = 1 - Math.exp(-DAMPING * Math.min(delta, 0.12));
    const key = keyRef.current;
    if (key) {
      key.color.lerp(target.key, blend);
      key.intensity += (target.keyIntensity - key.intensity) * blend;
      key.position.lerp(target.keyPosition, blend);
    }
    const rim = rimRef.current;
    if (rim) {
      rim.color.lerp(target.rim, blend);
      rim.intensity += (target.rimIntensity - rim.intensity) * blend;
    }
    const glow = glowRef.current;
    if (glow) {
      glow.color.lerp(target.glow, blend);
      glow.intensity += (target.glowIntensity - glow.intensity) * blend;
    }
    const fill = fillRef.current;
    if (fill) {
      fill.color.lerp(target.fillSky, blend);
      fill.groundColor.lerp(target.fillGround, blend);
      fill.intensity += (target.fillIntensity - fill.intensity) * blend;
    }
    const fog = scene.fog;
    if (fog && fog instanceof THREE.FogExp2) {
      fog.color.lerp(target.fog, blend);
      fog.density += (target.fogDensity - fog.density) * blend;
    }
    const background = scene.background;
    if (background instanceof THREE.Color) background.lerp(target.background, blend);
    gl.toneMappingExposure += (target.exposure - gl.toneMappingExposure) * blend;
  });

  return (
    <group name="lighting">
      <hemisphereLight
        ref={fillRef}
        args={[ambience.fill.sky, ambience.fill.ground, target.fillIntensity]}
      />
      <directionalLight
        ref={keyRef}
        castShadow
        position={ambience.key.position}
        intensity={target.keyIntensity}
        color={ambience.key.color}
        shadow-mapSize={[quality.shadowMapSize, quality.shadowMapSize]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.022}
        shadow-camera-near={0.5}
        shadow-camera-far={32}
        shadow-camera-left={-7.5}
        shadow-camera-right={7.5}
        shadow-camera-top={7.5}
        shadow-camera-bottom={-7.5}
      />
      <directionalLight
        ref={rimRef}
        position={[-6.4, 4.6, -7.2]}
        intensity={target.rimIntensity}
        color={ambience.rim.color}
      />
      <directionalLight
        name="armor-fill"
        color="#dce8ff"
        position={[4.6, 5.4, 6.5]}
        intensity={ARMOR_FILL}
      />
      <directionalLight
        ref={glowRef}
        position={[0.4, 2.2, 8.6]}
        intensity={0.3 + ambience.torch.intensity * 0.014}
        color={ambience.torch.color}
      />
    </group>
  );
}
