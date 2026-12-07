import { useMemo } from 'react';
import type { JSX } from 'react';
import { useGameStore } from '../store/useGameStore';
import { boardLabels } from './boardLabels';
import { createCoordinateTexture } from './textures';

const LABEL_SCALE = 0.46;

export function BoardCoordinates(): JSX.Element {
  const playerColor = useGameStore((state) => state.playerColor);
  const labels = useMemo(() => boardLabels(playerColor), [playerColor]);
  const accent = playerColor === 'w' ? '#f0d68f' : '#ff9d7a';

  return (
    <group name="board-coordinates">
      {labels.map((label) => (
        <mesh
          key={label.key}
          name={`coord-${label.key}`}
          position={label.position}
          rotation={label.rotation}
          scale={[LABEL_SCALE, LABEL_SCALE, 1]}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={createCoordinateTexture(label.text, accent)}
            transparent
            depthWrite={false}
            depthTest={false}
            toneMapped={false}
            opacity={0.82}
          />
        </mesh>
      ))}
    </group>
  );
}
