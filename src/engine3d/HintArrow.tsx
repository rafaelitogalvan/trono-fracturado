import type { JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Object3D } from 'three';
import { useGameStore } from '../store/useGameStore';
import { squareToWorld } from './geometry';

const GOLD = '#f3c76a';
const CRIMSON = '#c8402c';
const SAVED = '#7cc4f0';

export function HintArrow(): JSX.Element | null {
  const hint = useGameStore((state) => state.activeHint);
  const pulseRef = useRef<Object3D>(null);
  const ringRef = useRef<Object3D>(null);

  useFrame((state) => {
    const time = state.clock.elapsedTime;
    const pulse = 1 + Math.sin(time * 3.4) * 0.06;
    if (pulseRef.current) pulseRef.current.scale.setScalar(pulse);
    if (ringRef.current) {
      ringRef.current.scale.setScalar(0.9 + Math.sin(time * 2.6) * 0.12);
      ringRef.current.rotation.y = time * 0.6;
    }
  });

  if (!hint) return null;
  const origin = squareToWorld(hint.best.from);
  const target = squareToWorld(hint.best.to);
  const dx = target.x - origin.x;
  const dz = target.z - origin.z;
  const distance = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz);

  return (
    <group name="hint-arrow">
      <group position={[origin.x, 0.13, origin.z]} rotation={[0, yaw, 0]} ref={pulseRef}>
        <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
          <ringGeometry args={[0.26, 0.34, 28]} />
          <meshBasicMaterial color={GOLD} side={2} transparent opacity={0.9} />
        </mesh>
        <mesh position={[0, 0, distance * 0.48]} raycast={() => null}>
          <boxGeometry args={[0.12, 0.045, Math.max(0.22, distance - 0.55)]} />
          <meshBasicMaterial color={GOLD} transparent opacity={0.82} />
        </mesh>
        <mesh position={[0, 0, distance - 0.18]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
          <coneGeometry args={[0.24, 0.46, 4]} />
          <meshBasicMaterial color={GOLD} />
        </mesh>
      </group>

      <mesh
        ref={ringRef}
        name="hint-target"
        position={[target.x, 0.12, target.z]}
        rotation={[Math.PI / 2, 0, 0]}
        raycast={() => null}
      >
        <ringGeometry args={[0.3, 0.4, 32]} />
        <meshBasicMaterial color={GOLD} side={2} transparent opacity={0.72} />
      </mesh>

      {hint.threatSquares.map((square) => {
        const point = squareToWorld(square);
        return (
          <mesh
            key={`threat-${square}`}
            name={`hint-threat-${square}`}
            position={[point.x, 0.105, point.z]}
            rotation={[Math.PI / 2, 0, 0]}
            raycast={() => null}
          >
            <ringGeometry args={[0.3, 0.37, 26]} />
            <meshBasicMaterial color={CRIMSON} side={2} transparent opacity={0.55} />
          </mesh>
        );
      })}

      {hint.savedFromSquare ? (
        <mesh
          name={`hint-saved-${hint.savedFromSquare}`}
          position={[squareToWorld(hint.savedFromSquare).x, 0.105, squareToWorld(hint.savedFromSquare).z]}
          rotation={[Math.PI / 2, 0, 0]}
          raycast={() => null}
        >
          <ringGeometry args={[0.28, 0.36, 26]} />
          <meshBasicMaterial color={SAVED} side={2} transparent opacity={0.6} />
        </mesh>
      ) : null}
    </group>
  );
}
