import { useEffect, useMemo } from 'react';
import type { JSX } from 'react';
import { getAmbience, isOpenTerrain } from '../campaign/ambience';
import { getCosmetic } from '../campaign/cosmetics';
import { allSquares } from '../core/constants';
import type { BoardSquare } from '../core/types';
import { qualityFor } from '../settings/preferences';
import { useCampaignStore } from '../store/useCampaignStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useGameStore } from '../store/useGameStore';
import { GEO, TILE_HEIGHT, squareToWorld } from './geometry';
import { Brazier } from './Brazier';
import { CombatGhosts } from './CombatGhosts';
import { BoardCoordinates } from './Coordinates';
import { CombatStage } from './CombatStage';
import { applyCosmeticAccent, getArenaMaterials, tileMaterialFor } from './materials';
import { Piece3D } from './PieceFactory';
import { HintArrow } from './HintArrow';
import { RunicIndicators } from './RunicIndicators';
import { Sparks } from './Sparks';

const CORNER = 4.88;
const MERLON_STEP = 1.08;
const WALL_BACK_HEIGHT = 0.46;
const WALL_SIDE_HEIGHT = 0.3;
const WALL_FRONT_HEIGHT = 0.16;

function rivetOffsets(count: number): number[] {
  if (count <= 1) return [0];
  return Array.from({ length: count }, (_, index) => (index - (count - 1) / 2) * 0.18);
}

const RIVET_SPOTS: [number, number][] = [
  [-4.7, -4.7],
  [4.7, -4.7],
  [-4.7, 4.7],
  [4.7, 4.7],
];

function Frame({ quality }: { quality: number }): JSX.Element {
  const materials = useMemo(() => getArenaMaterials(), []);
  const rivetsPerEdge = useMemo(() => (quality >= 0.7 ? 3 : 1), [quality]);
  const merlons = useMemo(() => {
    const positions: [number, number, number][] = [];
    const backMerlonY = -0.06 + WALL_BACK_HEIGHT / 2 + 0.17;
    const sideMerlonY = -0.22 + WALL_SIDE_HEIGHT / 2 + 0.17;
    for (let offset = -4.3; offset <= 4.31; offset += MERLON_STEP) {
      positions.push([offset, backMerlonY, -4.7]);
      positions.push([-4.7, sideMerlonY, offset]);
      positions.push([4.7, sideMerlonY, offset]);
    }
    return positions;
  }, []);

  return (
    <group name="board-frame">
      <mesh
        name="frame-plinth"
        geometry={GEO.box}
        material={materials.stoneCarved}
        position={[0, -0.46, 0]}
        scale={[10.8, 0.24, 10.8]}
        receiveShadow
      />
      <mesh
        name="frame-step"
        geometry={GEO.box}
        material={materials.stone}
        position={[0, -0.32, 0]}
        scale={[10.36, 0.14, 10.36]}
        receiveShadow
      />
      <mesh
        name="frame-foundation"
        geometry={GEO.box}
        material={materials.stone}
        position={[0, -0.24, 0]}
        scale={[10.2, 0.12, 10.2]}
        receiveShadow
      />
      <mesh
        name="frame-rail-back"
        geometry={GEO.box}
        material={materials.woodRail}
        position={[0, -0.05, -4.44]}
        scale={[9.36, 0.18, 0.36]}
        castShadow
        receiveShadow
      />
      <mesh
        name="frame-rail-front"
        geometry={GEO.box}
        material={materials.woodRail}
        position={[0, -0.16, 4.44]}
        scale={[9.36, 0.1, 0.36]}
        receiveShadow
      />
      <mesh
        name="frame-rail-left"
        geometry={GEO.box}
        material={materials.woodRail}
        position={[-4.44, -0.09, 0]}
        scale={[0.36, 0.16, 9.36]}
        castShadow
        receiveShadow
      />
      <mesh
        name="frame-rail-right"
        geometry={GEO.box}
        material={materials.woodRail}
        position={[4.44, -0.09, 0]}
        scale={[0.36, 0.16, 9.36]}
        castShadow
        receiveShadow
      />
      <mesh
        name="frame-wall-back"
        geometry={GEO.box}
        material={materials.stone}
        position={[0, -0.06, -4.7]}
        scale={[10.2, WALL_BACK_HEIGHT, 0.55]}
        castShadow
        receiveShadow
      />
      <mesh
        name="frame-wall-front"
        geometry={GEO.box}
        material={materials.stone}
        position={[0, -0.36, 4.7]}
        scale={[10.2, WALL_FRONT_HEIGHT, 0.55]}
        receiveShadow
      />
      <mesh
        name="frame-wall-left"
        geometry={GEO.box}
        material={materials.stone}
        position={[-4.7, -0.22, 0]}
        scale={[0.55, WALL_SIDE_HEIGHT, 10.2]}
        castShadow
        receiveShadow
      />
      <mesh
        name="frame-wall-right"
        geometry={GEO.box}
        material={materials.stone}
        position={[4.7, -0.22, 0]}
        scale={[0.55, WALL_SIDE_HEIGHT, 10.2]}
        castShadow
        receiveShadow
      />
      {merlons.map((position, index) => (
        <mesh
          key={`${position[0]}-${position[2]}-${index}`}
          name="frame-merlon"
          geometry={GEO.box}
          material={materials.merlon}
          position={position}
          scale={[0.4, 0.34, 0.5]}
          castShadow
          receiveShadow
        />
      ))}
      {[
        [-CORNER, -CORNER],
        [CORNER, -CORNER],
        [-CORNER, CORNER],
        [CORNER, CORNER],
      ].map(([x, z]) => (
        <group key={`${x}-${z}`} name="frame-tower" position={[x, 0, z]}>
          <mesh geometry={GEO.cylinder} material={materials.stoneCarved} position={[0, 0.3, 0]} scale={[1.05, 1.2, 1.05]} castShadow receiveShadow />
          <mesh geometry={GEO.cylinderTaper} material={materials.merlon} position={[0, 0.98, 0]} scale={[1.1, 0.24, 1.1]} castShadow />
          <mesh geometry={GEO.torus} material={materials.bronze} position={[0, 0.62, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.02, 1.02, 0.35]} castShadow />
        </group>
      ))}
      {RIVET_SPOTS.map(([x, z]) => (
        <group key={`bracket-${x}-${z}`} name="frame-bracket" position={[x * 0.94, -0.02, z * 0.94]}>
          <mesh
            geometry={GEO.box}
            material={materials.iron}
            position={[0, 0, -z * 0.06]}
            scale={[0.62, 0.06, 0.14]}
            castShadow
          />
          <mesh
            geometry={GEO.box}
            material={materials.iron}
            position={[-x * 0.06, 0, 0]}
            scale={[0.14, 0.06, 0.62]}
            castShadow
          />
          {rivetOffsets(rivetsPerEdge).map((offset) => (
            <mesh
              key={`rivet-x-${offset}`}
              name="frame-rivet"
              geometry={GEO.sphereDetail}
              material={materials.bronze}
              position={[offset, 0.04, -z * 0.08]}
              scale={[0.07, 0.07, 0.07]}
              castShadow
            />
          ))}
          {rivetOffsets(rivetsPerEdge).map((offset) => (
            <mesh
              key={`rivet-z-${offset}`}
              name="frame-rivet"
              geometry={GEO.sphereDetail}
              material={materials.bronze}
              position={[-x * 0.08, 0.04, offset]}
              scale={[0.07, 0.07, 0.07]}
              castShadow
            />
          ))}
        </group>
      ))}
    </group>
  );
}

export function Board3D(): JSX.Element {
  const board = useGameStore((state) => state.board);
  const selected = useGameStore((state) => state.selected);
  const selectSquare = useGameStore((state) => state.selectSquare);
  const playerColor = useGameStore((state) => state.playerColor);
  const ambienceId = useGameStore((state) => state.ambience);
  const selectedCosmetic = useCampaignStore((state) => state.selectedCosmetic);
  const particleQuality = qualityFor(useSettingsStore((state) => state.graphics)).particles;
  const squares = useMemo(() => allSquares(), []);
  const ambience = getAmbience(ambienceId);
  const outdoors = isOpenTerrain(ambienceId);

  useEffect(() => {
    const cosmetic = getCosmetic(selectedCosmetic);
    applyCosmeticAccent(playerColor === 'w' ? 'dawn' : 'ash', cosmetic ? cosmetic.rune : null);
  }, [selectedCosmetic, playerColor]);

  return (
    <group name="arena">
      {outdoors ? (
        <mesh name="board-frame" position={[0, -0.36, 0]} scale={[9.35, 0.44, 9.35]} geometry={GEO.box} receiveShadow>
          <meshStandardMaterial color={ambienceId === 'coast' ? '#726654' : '#574333'} roughness={0.92} />
        </mesh>
      ) : <Frame quality={particleQuality} />}
      {squares.map((square: BoardSquare) => {
        const file = square.charCodeAt(0) - 97;
        const rank = Number.parseInt(square[1], 10) - 1;
        const light = (file + rank) % 2 === 1;
        const { x, z } = squareToWorld(square);
        return (
          <mesh
            key={square}
            name={`tile-${square}`}
            geometry={GEO.roundedTile}
            material={tileMaterialFor(light, square)}
            position={[x, -TILE_HEIGHT / 2, z]}
            receiveShadow
            onClick={(event) => {
              event.stopPropagation();
              selectSquare(square);
            }}
          />
        );
      })}
      <RunicIndicators />
      <HintArrow />
      <BoardCoordinates />
      {board.map((piece) => (
        <Piece3D
          key={`${piece.square}-${piece.color}-${piece.type}`}
          piece={piece}
          selected={selected === piece.square}
        />
      ))}
      <CombatGhosts />
      <CombatStage />
      {!outdoors ? <>
      <Brazier position={[-CORNER, 1.32, -CORNER]} seed={1.3} intensity={ambience.torch.intensity} color={ambience.torch.color} quality={particleQuality} />
      <Brazier position={[CORNER, 1.32, -CORNER]} seed={4.7} intensity={ambience.torch.intensity} color={ambience.torch.color} quality={particleQuality} />
      <Brazier position={[-CORNER, 1.32, CORNER]} seed={8.1} intensity={ambience.torch.intensity} color={ambience.torch.color} quality={particleQuality} />
      <Brazier position={[CORNER, 1.32, CORNER]} seed={2.9} intensity={ambience.torch.intensity} color={ambience.torch.color} quality={particleQuality} />
      <Sparks quality={particleQuality} />
      </> : null}
    </group>
  );
}
