import { Suspense, useCallback, useEffect, useMemo, useRef } from 'react';
import type { JSX, ReactNode } from 'react';
import { useAnimations, useGLTF } from '@react-three/drei';
import type { PreloadedModel } from './models/modelPreload';
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { extendWithKtx2 } from './models/ktx2Support';
import type { PieceColor, PieceType } from '../core/types';
import { modelPath, resolveClipName } from './models/pieceModels';
import type { PieceAnimation } from './models/pieceModels';
import { modelAvailability } from './models/modelRegistry';
import {
  MODEL_FORWARD_YAW,
  MODEL_TARGET_HEIGHT,
  applyFactionTint,
  hardenMeshes,
  measureModelBounds,
  normalizeModelHeight,
} from './models/modelTint';
import { fadeOutAction, startAction, startIdle, stopMixer } from './models/modelActions';
import { useModelStatus, usePreloadedModel } from './models/useModelAvailability';

export type ClipPlayback = (name: PieceAnimation) => void;

function cloneInstance(source: THREE.Object3D): THREE.Object3D {
  try {
    return cloneSkeleton(source);
  } catch {
    return source.clone(true);
  }
}

const MIN_INSTANCE_HEIGHT = MODEL_TARGET_HEIGHT * 0.4;

function assertInstanceHeight(root: THREE.Object3D): void {
  const size = measureModelBounds(root).getSize(new THREE.Vector3());
  if (!Number.isFinite(size.y) || size.y < MIN_INSTANCE_HEIGHT) {
    throw new Error('instancia con escala degenerada');
  }
}

function collectMaterials(root: THREE.Object3D): THREE.Material[] {
  const found = new Set<THREE.Material>();
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) found.add(material);
  });
  return [...found];
}

interface LoadedModelProps {
  type: PieceType;
  color: PieceColor;
  onReady?: (play: ClipPlayback) => void;
}

function ModelInstance({ gltf, type, color, onReady }: LoadedModelProps & { gltf: PreloadedModel }): JSX.Element {
  const current = useRef<THREE.AnimationAction | null>(null);

  const instance = useMemo(() => {
    const group = new THREE.Group();
    group.name = `model-${type}-${color}`;
    const cloned = cloneInstance(gltf.scene);
    hardenMeshes(cloned);
    applyFactionTint(cloned, color);
    normalizeModelHeight(cloned);
    cloned.updateMatrixWorld(true);
    group.add(cloned);
    assertInstanceHeight(group);
    return group;
  }, [gltf.scene, type, color]);

  const { actions, mixer } = useAnimations(gltf.animations, instance);
  const clipNames = useMemo(() => gltf.animations.map((clip) => clip.name), [gltf.animations]);

  useEffect(() => {
    const owned = collectMaterials(instance);
    return () => {
      for (const material of owned) material.dispose();
    };
  }, [instance]);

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

    const idleClip = resolveClipName(clipNames, 'idle') ?? clipNames[0] ?? null;
    const idle = idleClip ? actions[idleClip] : null;
    if (idle) {
      startIdle(idle);
      current.current = idle;
    }

    onReady?.(play);
    return () => {
      stopMixer(mixer);
      current.current = null;
    };
  }, [actions, clipNames, mixer, onReady]);

  return <primitive object={instance} rotation={[0, MODEL_FORWARD_YAW, 0]} />;
}

function GLTFModel(props: LoadedModelProps): JSX.Element {
  const gltf = useGLTF(modelPath(props.type), true, true, extendWithKtx2);
  return <ModelInstance gltf={gltf} {...props} />;
}

function LoadedModel({ type, color, onReady, cached }: LoadedModelProps & { cached: PreloadedModel | null }): JSX.Element {
  if (cached) return <ModelInstance gltf={cached} type={type} color={color} onReady={onReady} />;
  return <GLTFModel type={type} color={color} onReady={onReady} />;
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
  const status = useModelStatus(type);
  const cached = usePreloadedModel(type);
  const handleReady = useCallback(
    (play: ClipPlayback) => {
      modelAvailability.markPresent(type);
      onReady?.(play);
    },
    [type, onReady],
  );

  if (status === 'absent') return null;
  return (
    <Suspense fallback={fallback}>
      <LoadedModel type={type} color={color} onReady={handleReady} cached={cached} />
    </Suspense>
  );
}
