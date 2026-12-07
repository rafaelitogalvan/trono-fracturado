import { Suspense, useEffect, useMemo } from 'react';
import type { JSX } from 'react';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { PieceType } from '../../core/types';
import { pieceHeight } from '../geometry';
import { modelPath, resolveClipName } from './pieceModels';
import type { PieceAnimation } from './pieceModels';
import { useModelAvailable } from './useModelAvailability';

export type ClipPlayback = (name: PieceAnimation) => void;

function LoadedModel({ type, onReady }: { type: PieceType; onReady?: (play: ClipPlayback) => void }): JSX.Element {
  const url = modelPath(type);
  const gltf = useGLTF(url);
  const group = useMemo(() => new THREE.Group(), []);
  const cloned = useMemo(() => cloneSkeleton(gltf.scene), [gltf.scene]);
  const { actions, mixer } = useAnimations(gltf.animations, group);
  const clipNames = useMemo(() => gltf.animations.map((clip) => clip.name), [gltf.animations]);

  useEffect(() => {
    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    box.getSize(size);
    const reference = pieceHeight(type);
    const scale = size.y > 0.0001 ? reference / size.y : 1;
    cloned.scale.setScalar(scale);
    cloned.position.set(0, -(box.min.y * scale), 0);
    cloned.traverse((child: THREE.Object3D) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    group.add(cloned);
    return () => {
      group.remove(cloned);
    };
  }, [cloned, group, type]);

  useEffect(() => {
    const play: ClipPlayback = (name) => {
      const clip = resolveClipName(clipNames, name);
      if (!clip) return;
      const action = actions[clip];
      if (!action) return;
      action.reset();
      action.setLoop(name === 'death' || name === 'attack' ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
      action.clampWhenFinished = name === 'death' || name === 'attack';
      action.fadeIn(0.12).play();
    };
    const idle = resolveClipName(clipNames, 'idle');
    if (idle) actions[idle]?.reset().play();
    onReady?.(play);
    return () => {
      mixer.stopAllAction();
    };
  }, [actions, clipNames, mixer, onReady]);

  return <primitive object={group} />;
}

export function ModelPiece({
  type,
  onReady,
}: {
  type: PieceType;
  onReady?: (play: ClipPlayback) => void;
}): JSX.Element | null {
  const available = useModelAvailable(type);
  if (!available) return null;
  return (
    <Suspense fallback={null}>
      <LoadedModel type={type} onReady={onReady} />
    </Suspense>
  );
}

