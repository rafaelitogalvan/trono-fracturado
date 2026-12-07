import { Suspense, useMemo } from 'react';
import type { JSX } from 'react';
import { Canvas } from '@react-three/fiber';
import type { AmbienceId } from '../campaign/ambience';
import { getAmbience } from '../campaign/ambience';
import { allSquares } from '../core/constants';
import { ArenaTerrain } from '../engine3d/ArenaTerrain';
import { GEO, TILE_HEIGHT, squareToWorld } from '../engine3d/geometry';
import { tileMaterialFor } from '../engine3d/materials';

export default function ScenarioPreview({ ambience }: { ambience: AmbienceId }): JSX.Element {
  const lighting = getAmbience(ambience);
  const squares = useMemo(() => allSquares(), []);
  return (
    <Canvas dpr={[1, 1.4]} frameloop="demand" camera={{ position: [9.5, 10.5, 12.2], fov: 48 }}
      fallback={<p className="scene-preview-placeholder">La vista 3D requiere WebGL.</p>}>
      <color attach="background" args={[lighting.background]} />
      <fogExp2 attach="fog" args={[lighting.fog.color, lighting.fog.density * .65]} />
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
