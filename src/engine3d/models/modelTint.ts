import * as THREE from 'three';
import type { PieceColor } from '../../core/types';
import { pieceScale } from '../geometry';

export const MODEL_TARGET_HEIGHT = 1.35;

export const MODEL_FORWARD_YAW = 0;

export const MIXAMO_FALLBACK_SCALE = 0.0135;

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

export function hardenMeshes(root: THREE.Object3D): number {
  let meshes = 0;
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshes += 1;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
  return meshes;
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
    mesh.frustumCulled = false;
  });
}

export function rootScaleFor(type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k'): number {
  return pieceScale(type) * 0.82;
}

export function measureModelBounds(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const local = new THREE.Box3();
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const bounds = mesh.geometry.boundingBox;
    if (!bounds) return;
    local.copy(bounds).applyMatrix4(mesh.matrixWorld);
    box.union(local);
  });
  return box;
}

export function normalizeModelHeight(
  object: THREE.Object3D,
  target = MODEL_TARGET_HEIGHT,
  fallbackScale = MIXAMO_FALLBACK_SCALE,
): number {
  const size = measureModelBounds(object).getSize(new THREE.Vector3());
  const scale = Number.isFinite(size.y) && size.y > 1e-5 ? target / size.y : fallbackScale;
  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : fallbackScale;
  object.scale.multiplyScalar(safeScale);
  const seated = measureModelBounds(object);
  const minY = Number.isFinite(seated.min.y) ? seated.min.y : 0;
  object.position.y -= minY;
  return safeScale;
}

export function idlePhase(duration: number, random: () => number = Math.random): number {
  if (!(duration > 0)) return 0;
  return random() * duration;
}
