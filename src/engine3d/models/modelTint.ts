import * as THREE from 'three';
import type { PieceColor } from '../../core/types';
import { pieceScale } from '../geometry';

export const MODEL_TARGET_HEIGHT = 1.35;

export const MODEL_FORWARD_YAW = 0;

export function pieceYaw(color: PieceColor): number {
  return color === 'w' ? Math.PI : 0;
}

export interface FactionTint {
  color: THREE.Color;
  emissive: THREE.Color;
  emissiveIntensity: number;
  metalness: number;
  roughness: number;
}

export const FACTION_TINT: Record<PieceColor, FactionTint> = {
  w: {
    color: new THREE.Color('#fff6e2'),
    emissive: new THREE.Color('#8a6a2a'),
    emissiveIntensity: 0.16,
    metalness: 0.58,
    roughness: 0.4,
  },
  b: {
    color: new THREE.Color('#b3a2ae'),
    emissive: new THREE.Color('#5c1712'),
    emissiveIntensity: 0.22,
    metalness: 0.5,
    roughness: 0.48,
  },
};

export type StandardMaterialLike = THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;

function isStandardMaterial(material: THREE.Material): material is StandardMaterialLike {
  const candidate = material as THREE.Material & {
    isMeshStandardMaterial?: boolean;
    isMeshPhysicalMaterial?: boolean;
  };
  return candidate.isMeshStandardMaterial === true || candidate.isMeshPhysicalMaterial === true;
}

export function tintMaterial(material: THREE.Material, color: PieceColor): THREE.Material {
  const clone = material.clone();
  if (!isStandardMaterial(clone)) return clone;
  const tint = FACTION_TINT[color];
  clone.color.multiply(tint.color);
  clone.emissive = tint.emissive.clone();
  clone.emissiveIntensity = tint.emissiveIntensity;
  clone.metalness = tint.metalness;
  clone.roughness = tint.roughness;
  clone.needsUpdate = true;
  return clone;
}

export function applyFactionTint(root: THREE.Object3D, color: PieceColor): void {
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const tinted = materials.map((material) => tintMaterial(material, color));
    mesh.material = Array.isArray(mesh.material) ? tinted : tinted[0];
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
}

export function rootScaleFor(type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k'): number {
  return pieceScale(type) * 0.82;
}

export function normalizeModelHeight(
  object: THREE.Object3D,
  target = MODEL_TARGET_HEIGHT,
): number {
  object.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(object);
  const size = new THREE.Vector3();
  box.getSize(size);
  const scale = size.y > 0.0001 ? target / size.y : 1;
  object.scale.multiplyScalar(scale);
  object.updateWorldMatrix(true, true);
  const scaled = new THREE.Box3().setFromObject(object);
  object.position.y -= scaled.min.y;
  return scale;
}

export function idlePhase(duration: number, random: () => number = Math.random): number {
  if (!(duration > 0)) return 0;
  return random() * duration;
}
