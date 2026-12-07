import type { JSX } from 'react';
import { useGameStore } from '../store/useGameStore';
import { squareToWorld } from './geometry';

export function HintArrow(): JSX.Element | null {
  const hint = useGameStore((state) => state.hintArrows);
  if (!hint) return null;
  const origin = squareToWorld(hint.from);
  const target = squareToWorld(hint.to);
  const dx = target.x - origin.x;
  const dz = target.z - origin.z;
  const distance = Math.hypot(dx, dz);
  return (
    <group position={[origin.x, .13, origin.z]} rotation={[0, Math.atan2(dx, dz), 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <ringGeometry args={[.26, .34, 24]} />
        <meshBasicMaterial color="#73e2ec" side={2} transparent opacity={.92} />
      </mesh>
      <mesh position={[0, 0, distance * .48]} raycast={() => null}>
        <boxGeometry args={[.11, .042, Math.max(.22, distance - .55)]} />
        <meshBasicMaterial color="#73e2ec" />
      </mesh>
      <mesh position={[0, 0, distance - .16]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <coneGeometry args={[.22, .42, 4]} />
        <meshBasicMaterial color="#73e2ec" />
      </mesh>
    </group>
  );
}
