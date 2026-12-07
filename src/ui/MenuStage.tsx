import { Suspense, useEffect, useMemo } from 'react';
import type { JSX } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { allSquares } from '../core/constants';
import type { BoardPiece, PieceColor, PieceType } from '../core/types';
import { Brazier } from '../engine3d/Brazier';
import { GEO, TILE_HEIGHT, squareToWorld } from '../engine3d/geometry';
import { tileMaterialFor } from '../engine3d/materials';
import { preloadBattleModels } from '../engine3d/models/modelPreload';
import { Ktx2Bootstrap } from '../engine3d/Ktx2Bootstrap';
import { WebGLContextGuard } from '../engine3d/WebGLContextGuard';
import { Piece3D } from '../engine3d/PieceFactory';
import { useGraphicsQuality, useIsMobileViewport } from '../settings/useGraphicsQuality';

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

function SceneDisposer(): null {
  const scene = useThree((state) => state.scene);
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    return () => {
      const textures = new Set<THREE.Texture>();
      const materials = new Set<THREE.Material>();
      const geometries = new Set<THREE.BufferGeometry>();
      scene.traverse((child) => {
        const mesh = child as { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
        if (mesh.geometry) geometries.add(mesh.geometry);
        const materialList = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        for (const material of materialList) {
          materials.add(material);
          for (const value of Object.values(material)) {
            if (value instanceof THREE.Texture) textures.add(value);
          }
        }
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      for (const texture of textures) texture.dispose();
      gl.dispose();
    };
  }, [scene, gl]);
  return null;
}

function MenuCanvas(): JSX.Element {
  const quality = useGraphicsQuality();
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
      <SceneDisposer />
      <Ktx2Bootstrap />
      <WebGLContextGuard onChange={() => undefined} />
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

function MenuBackdrop(): JSX.Element {
  return (
    <div className="menu-stage-flat" aria-hidden="true">
      <div className="menu-stage-haze" />
      <div className="menu-stage-torches">
        {[0, 1, 2, 3].map((index) => <span key={`torch-${index}`} className={`menu-stage-torch is-${index}`} />)}
      </div>
      <div className="menu-stage-embers">
        {Array.from({ length: 18 }, (_, index) => (
          <span key={`ember-${index}`} style={{ animationDelay: `${(index * 0.47) % 6}s`, left: `${(index * 37) % 100}%` }} />
        ))}
      </div>
      <div className="menu-stage-floor" />
    </div>
  );
}

export default function MenuStage(): JSX.Element {
  const mobile = useIsMobileViewport();
  if (mobile) return <MenuBackdrop />;
  return <MenuCanvas />;
}
