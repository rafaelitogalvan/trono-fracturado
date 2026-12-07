import { useEffect, useMemo } from 'react';
import type { JSX } from 'react';
import { getAmbience } from '../campaign/ambience';
import { getCosmetic } from '../campaign/cosmetics';
import { allSquares } from '../core/constants';
import type { BoardSquare } from '../core/types';
import { qualityFor } from '../settings/preferences';
import { useCampaignStore } from '../store/useCampaignStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useGameStore } from '../store/useGameStore';
import { GEO, TILE_HEIGHT, squareToWorld } from './geometry';
import { CombatGhosts } from './CombatGhosts';
import { BoardCoordinates } from './Coordinates';
import { CombatStage } from './CombatStage';
import { applyCosmeticAccent, getArenaMaterials } from './materials';
import { probePieceModels } from './models/modelRegistry';
import { preloadPieceModels } from './models/useModelAvailability';
import { Piece3D } from './PieceFactory';
import { RunicIndicators } from './RunicIndicators';
import { Sparks } from './Sparks';
import { Torch } from './Torch';

const CORNER = 4.88;
const MERLON_STEP = 1.08;
const WALL_BACK_HEIGHT = 0.46;
const WALL_SIDE_HEIGHT = 0.3;
const WALL_FRONT_HEIGHT = 0.16;

function Frame(): JSX.Element {
  const materials = useMemo(() => getArenaMaterials(), []);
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
        name="frame-foundation"
        geometry={GEO.box}
        material={materials.stone}
        position={[0, -0.28, 0]}
        scale={[10.2, 0.32, 10.2]}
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
          <mesh geometry={GEO.cylinder} material={materials.stone} position={[0, 0.3, 0]} scale={[1.05, 1.2, 1.05]} castShadow receiveShadow />
          <mesh geometry={GEO.cylinderTaper} material={materials.merlon} position={[0, 0.98, 0]} scale={[1.1, 0.24, 1.1]} castShadow />
          <mesh geometry={GEO.torus} material={materials.iron} position={[0, 0.6, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.02, 1.02, 0.35]} castShadow />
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
  const materials = useMemo(() => getArenaMaterials(), []);
  const squares = useMemo(() => allSquares(), []);
  const ambience = getAmbience(ambienceId);

  useEffect(() => {
    void probePieceModels()
      .then(() => {
        preloadPieceModels();
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const cosmetic = getCosmetic(selectedCosmetic);
    applyCosmeticAccent(playerColor === 'w' ? 'dawn' : 'ash', cosmetic ? cosmetic.rune : null);
  }, [selectedCosmetic, playerColor]);

  return (
    <group name="arena">
      <Frame />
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
            material={light ? materials.lightTile : materials.darkTile}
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
      <BoardCoordinates />
      {board.map((piece) => (
        <Piece3D
          key={`${piece.color}${piece.type}-${piece.square}`}
          piece={piece}
          selected={selected === piece.square}
        />
      ))}
      <CombatGhosts />
      <CombatStage />
      <Torch position={[-CORNER, 1.32, -CORNER]} seed={1.3} intensity={ambience.torch.intensity} color={ambience.torch.color} />
      <Torch position={[CORNER, 1.32, -CORNER]} seed={4.7} intensity={ambience.torch.intensity} color={ambience.torch.color} />
      <Torch position={[-CORNER, 1.32, CORNER]} seed={8.1} intensity={ambience.torch.intensity} color={ambience.torch.color} />
      <Torch position={[CORNER, 1.32, CORNER]} seed={2.9} intensity={ambience.torch.intensity} color={ambience.torch.color} />
      <Sparks quality={particleQuality} />
    </group>
  );
}
