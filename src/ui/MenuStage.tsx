import { Suspense, useEffect, useMemo } from 'react';
import type { JSX } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { allSquares } from '../core/constants';
import type { BoardPiece, PieceColor, PieceType } from '../core/types';
import { Brazier } from '../engine3d/Brazier';
import { GEO, TILE_HEIGHT, squareToWorld } from '../engine3d/geometry';
import { tileMaterialFor } from '../engine3d/materials';
import { preloadBattleModels } from '../engine3d/models/modelPreload';
import { Piece3D } from '../engine3d/PieceFactory';
import { useSettingsStore } from '../store/useSettingsStore';
import { qualityFor } from '../settings/preferences';

const FORMATION: { type: PieceType; color: PieceColor; file: string; rank: string }[] = [
  { type: 'r', color: 'w', file: 'a', rank: '1' },
  { type: 'n', color: 'w', file: 'b', rank: '1' },
  { type: 'q', color: 'w', file: 'd', rank: '1' },
  { type: 'k', color: 'w', file: 'e', rank: '1' },
  { type: 'b', color: 'w', file: 'g', rank: '1' },
  { type: 'n', color: 'w', file: 'h', rank: '1' },
  { type: 'p', color: 'w', file: 'c', rank: '2' },
  { type: 'p', color: 'w', file: 'd', rank: '2' },
  { type: 'p', color: 'w', file: 'e', rank: '2' },
  { type: 'p', color: 'w', file: 'f', rank: '2' },
  { type: 'r', color: 'b', file: 'a', rank: '8' },
  { type: 'n', color: 'b', file: 'b', rank: '8' },
  { type: 'q', color: 'b', file: 'd', rank: '8' },
  { type: 'k', color: 'b', file: 'e', rank: '8' },
  { type: 'b', color: 'b', file: 'g', rank: '8' },
  { type: 'n', color: 'b', file: 'h', rank: '8' },
  { type: 'p', color: 'b', file: 'c', rank: '7' },
  { type: 'p', color: 'b', file: 'd', rank: '7' },
  { type: 'p', color: 'b', file: 'e', rank: '7' },
  { type: 'p', color: 'b', file: 'f', rank: '7' },
];

const CORNERS: [number, number][] = [[-4.9, -4.9], [4.9, -4.9], [-4.9, 4.9], [4.9, 4.9]];

function MenuStage(): JSX.Element {
  const quality = qualityFor(useSettingsStore((state) => state.graphics));
  const squares = useMemo(() => allSquares(), []);
  const pieces = useMemo<BoardPiece[]>(
    () =>
      FORMATION.map((entry) => ({
        square: `${entry.file}${entry.rank}` as BoardPiece['square'],
        type: entry.type,
        color: entry.color,
        faction: entry.color === 'w' ? 'dawn' : 'ash',
      })),
    [],
  );

  useEffect(() => {
    void preloadBattleModels();
  }, []);

  return (
    <Canvas
      className="menu-stage-canvas"
      shadows
      dpr={quality.dpr}
      camera={{ position: [7.6, 6.2, 8.4], fov: 42, near: 0.1, far: 120 }}
      gl={{ antialias: true }}
    >
      <color attach="background" args={['#080609']} />
      <fogExp2 attach="fog" args={['#0d0a10', 0.045]} />
      <hemisphereLight args={['#ffe8c8', '#221b18', 0.55]} />
      <directionalLight
        color="#fff0d6"
        intensity={1.5}
        position={[6.4, 9.2, 5.4]}
        castShadow={quality.shadows}
        shadow-mapSize-width={quality.shadowMapSize}
        shadow-mapSize-height={quality.shadowMapSize}
      />
      <directionalLight color="#8ab4f8" intensity={0.6} position={[-6.4, 4.2, -4.8]} />
      {CORNERS.map(([x, z], index) => (
        <Brazier
          key={`menu-brazier-${index}`}
          position={[x, 0, z]}
          seed={index * 37 + 3}
          intensity={22}
          quality={quality.particles}
        />
      ))}
      {squares.map((square) => {
        const { x, z } = squareToWorld(square);
        const light = (square.charCodeAt(0) + Number(square[1])) % 2 === 1;
        return (
          <mesh
            key={square}
            geometry={GEO.roundedTile}
            material={tileMaterialFor(light, square)}
            position={[x, -TILE_HEIGHT / 2, z]}
            receiveShadow
          />
        );
      })}
      <Suspense fallback={null}>
        {pieces.map((piece) => (
          <Piece3D key={`${piece.square}-${piece.color}-${piece.type}`} piece={piece} selected={false} />
        ))}
      </Suspense>
      <OrbitControls
        makeDefault
        autoRotate
        autoRotateSpeed={0.42}
        enablePan={false}
        enableZoom={false}
        minPolarAngle={0.62}
        maxPolarAngle={1.16}
        target={[0, 0.5, 0]}
      />
    </Canvas>
  );
}

export default MenuStage;
