import { Suspense, useCallback, useMemo } from 'react';
import type { JSX } from 'react';
import { Canvas } from '@react-three/fiber';
import type { RootState } from '@react-three/fiber';
import * as THREE from 'three';
import type { AmbienceId } from '../campaign/ambience';
import { getAmbience } from '../campaign/ambience';
import { allSquares } from '../core/constants';
import { ArenaTerrain } from '../engine3d/ArenaTerrain';
import { GEO, TILE_HEIGHT, squareToWorld } from '../engine3d/geometry';
import { tileMaterialFor } from '../engine3d/materials';

const PREVIEW_TARGET = new THREE.Vector3(0, 0.4, 0);

export default function ScenarioPreview({ ambience }: { ambience: AmbienceId }): JSX.Element {
  const lighting = getAmbience(ambience);
  const squares = useMemo(() => allSquares(), []);
  const frameCamera = useCallback((state: RootState) => {
    state.camera.position.set(7.4, 5.2, 9.6);
    state.camera.lookAt(PREVIEW_TARGET);
  }, []);
  return (
    <Canvas dpr={[1, 1.4]} frameloop="always" onCreated={frameCamera}
      camera={{ position: [7.4, 5.2, 9.6], fov: 44, near: 0.1, far: 4000 }}
      fallback={<p className="scene-preview-placeholder">La vista 3D requiere WebGL.</p>}>
      <color attach="background" args={[lighting.background]} />
      <fogExp2 attach="fog" args={[lighting.fog.color, lighting.fog.density * 0.55]} />
      <hemisphereLight args={[lighting.fill.sky, lighting.fill.ground, 1.15]} />
      <directionalLight color={lighting.key.color} intensity={lighting.key.intensity} position={lighting.key.position} />
      <Suspense fallback={null}><ArenaTerrain ambience={ambience} /></Suspense>
      {squares.map((square) => {
        const { x, z } = squareToWorld(square);
        const light = (square.charCodeAt(0) + Number(square[1])) % 2 === 1;
        return <mesh key={square} geometry={GEO.roundedTile} material={tileMaterialFor(light, square)}
          position={[x, -TILE_HEIGHT / 2, z]} />;
      })}
    </Canvas>
  );
}
