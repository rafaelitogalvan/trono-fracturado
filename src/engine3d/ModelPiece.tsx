import { Suspense, useEffect, useMemo, useRef } from 'react';
import type { JSX, ReactNode } from 'react';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { PieceColor, PieceType } from '../core/types';
import { modelPath, resolveClipName } from './models/pieceModels';
import type { PieceAnimation } from './models/pieceModels';
import { MODEL_FORWARD_YAW, applyFactionTint, normalizeModelHeight } from './models/modelTint';
import { fadeOutAction, startAction, startIdle, stopMixer } from './models/modelActions';
import { useModelAvailable } from './models/useModelAvailability';

export type ClipPlayback = (name: PieceAnimation) => void;

interface LoadedModelProps {
  type: PieceType;
  color: PieceColor;
  onReady?: (play: ClipPlayback) => void;
}

function LoadedModel({ type, color, onReady }: LoadedModelProps): JSX.Element {
  const gltf = useGLTF(modelPath(type));
  const group = useMemo(() => new THREE.Group(), []);
  const cloned = useMemo(() => cloneSkeleton(gltf.scene), [gltf.scene]);
  const { actions, mixer } = useAnimations(gltf.animations, group);
  const clipNames = useMemo(() => gltf.animations.map((clip) => clip.name), [gltf.animations]);
  const current = useRef<THREE.AnimationAction | null>(null);

  useEffect(() => {
    applyFactionTint(cloned, color);
    normalizeModelHeight(cloned);
    group.add(cloned);
    return () => {
      group.remove(cloned);
    };
  }, [cloned, color, group]);

  useEffect(() => {
    const play: ClipPlayback = (name) => {
      const clip = resolveClipName(clipNames, name);
      if (!clip) return;
      const action = actions[clip];
      if (!action || action === current.current) return;
      if (current.current) fadeOutAction(current.current);
      startAction(action, name);
      current.current = action;
    };

    const idleClip = resolveClipName(clipNames, 'idle');
    if (idleClip) {
      const idle = actions[idleClip];
      if (idle) {
        startIdle(idle);
        current.current = idle;
      }
    }

    onReady?.(play);
    return () => {
      stopMixer(mixer);
      current.current = null;
    };
  }, [actions, clipNames, mixer, onReady]);

  return <primitive object={group} rotation={[0, MODEL_FORWARD_YAW, 0]} />;
}

export function ModelPiece({
  type,
  color,
  onReady,
  fallback = null,
}: {
  type: PieceType;
  color: PieceColor;
  onReady?: (play: ClipPlayback) => void;
  fallback?: ReactNode;
}): JSX.Element | null {
  const available = useModelAvailable(type);
  if (!available) return null;
  return (
    <Suspense fallback={fallback}>
      <LoadedModel type={type} color={color} onReady={onReady} />
    </Suspense>
  );
}
