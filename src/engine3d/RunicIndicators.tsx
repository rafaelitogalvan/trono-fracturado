import { useMemo, useRef } from 'react';
import type { JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { BoardSquare } from '../core/types';
import { useGameStore } from '../store/useGameStore';
import { GEO, squareToWorld } from './geometry';
import { getArenaMaterials } from './materials';

type IndicatorKind = 'select' | 'move' | 'capture' | 'last';

interface Indicator {
  key: string;
  square: BoardSquare;
  kind: IndicatorKind;
}

const SIDE_Y = 0.098;

export function RunicIndicators(): JSX.Element {
  const selected = useGameStore((state) => state.selected);
  const legalTargets = useGameStore((state) => state.legalTargets);
  const lastMove = useGameStore((state) => state.lastMove);
  const isResolving = useGameStore((state) => state.isResolving);
  const materials = useMemo(() => getArenaMaterials(), []);
  const groupRef = useRef<THREE.Group>(null);

  const indicators = useMemo(() => {
    const items: Indicator[] = [];
    if (isResolving) return items;
    if (lastMove) {
      if (lastMove.from !== selected) items.push({ key: `last-${lastMove.from}`, square: lastMove.from, kind: 'last' });
      if (lastMove.to !== selected) items.push({ key: `last-${lastMove.to}`, square: lastMove.to, kind: 'last' });
    }
    if (selected) items.push({ key: `sel-${selected}`, square: selected, kind: 'select' });
    for (const target of legalTargets) {
      items.push({
        key: `target-${target.square}`,
        square: target.square,
        kind: target.kind === 'capture' ? 'capture' : 'move',
      });
    }
    return items;
  }, [lastMove, legalTargets, selected, isResolving]);

  useFrame(({ clock }) => {
    const group = groupRef.current;
    if (!group) return;
    const t = clock.elapsedTime;
    for (const child of group.children) {
      const kind = child.userData.kind as IndicatorKind | undefined;
      const phase = (child.userData.phase as number) ?? 0;
      if (kind === 'select') {
        child.scale.setScalar(1 + Math.sin(t * 2.2) * 0.012);
        continue;
      }
      if (kind === 'move') {
        child.scale.setScalar(0.94 + Math.sin(t * 2.6 + phase) * 0.05);
        continue;
      }
      if (kind === 'capture') {
        const pulse = (Math.sin(t * 3.4 + phase) + 1) / 2;
        child.scale.setScalar(0.96 + pulse * 0.06);
        continue;
      }
      child.scale.setScalar(1);
    }
  });

  return (
    <group ref={groupRef}>
      {indicators.map((indicator, index) => {
        const { x, z } = squareToWorld(indicator.square);
        const y = SIDE_Y;
        if (indicator.kind === 'select') {
          return (
            <group key={indicator.key} position={[x, y, z]} userData={{ kind: 'select', phase: 0 }}>
              <mesh
                name="marker-select"
                geometry={GEO.markerQuad}
                material={materials.goldRing}
                rotation={[-Math.PI / 2, 0, 0]}
              />
            </group>
          );
        }
        if (indicator.kind === 'capture') {
          return (
            <group key={indicator.key} position={[x, y, z]} userData={{ kind: 'capture', phase: index * 0.8 }}>
              <mesh
                name="marker-capture"
                geometry={GEO.markerRing}
                material={materials.crimsonRing}
                rotation={[-Math.PI / 2, 0, 0]}
              />
            </group>
          );
        }
        if (indicator.kind === 'last') {
          return (
            <group key={indicator.key} position={[x, y - 0.004, z]} userData={{ kind: 'last', phase: 0 }}>
              <mesh
                name="last-move-plate"
                geometry={GEO.markerPlate}
                material={materials.lastMovePlate}
                rotation={[-Math.PI / 2, 0, 0]}
                position={[0, -0.012, 0]}
              />
            </group>
          );
        }
        return (
          <group key={indicator.key} position={[x, y, z]} userData={{ kind: 'move', phase: index * 0.55 }}>
            <mesh
              name="marker-move"
              geometry={GEO.markerDot}
              material={materials.arcaneRing}
              rotation={[-Math.PI / 2, 0, 0]}
            />
          </group>
        );
      })}
    </group>
  );
}
