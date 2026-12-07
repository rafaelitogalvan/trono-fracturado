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
  metalnessDelta: number;
  roughnessDelta: number;
  rimColor: THREE.Color;
  rimIntensity: number;
  rimPower: number;
}

export const FACTION_TINT: Record<PieceColor, FactionTint> = {
  w: {
    color: new THREE.Color('#f6f0e4'),
    emissive: new THREE.Color('#ffd98e'),
    emissiveIntensity: 0.14,
    metalnessDelta: 0.18,
    roughnessDelta: -0.12,
    rimColor: new THREE.Color('#ffd98e'),
    rimIntensity: 0.14,
    rimPower: 2.6,
  },
  b: {
    color: new THREE.Color('#38282e'),
    emissive: new THREE.Color('#ff3b1f'),
    emissiveIntensity: 0.32,
    metalnessDelta: 0.1,
    roughnessDelta: -0.06,
    rimColor: new THREE.Color('#ff3b1f'),
    rimIntensity: 0.32,
    rimPower: 2.0,
  },
};

export const FACTION_RIM_SHADER_KEY = 'faction-rim-v1';

const RIM_UNIFORM_DECL = 'uniform vec3 uRimColor;\nuniform float uRimIntensity;\nuniform float uRimPower;';

const RIM_FRAGMENT = `#include <emissivemap_fragment>
  float rimFacing = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
  totalEmissiveRadiance += uRimColor * (uRimIntensity * pow(rimFacing, uRimPower));`;

export function attachFactionRim(material: StandardMaterialLike, tint: FactionTint): void {
  const rimColor = tint.rimColor.clone();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: rimColor };
    shader.uniforms.uRimIntensity = { value: tint.rimIntensity };
    shader.uniforms.uRimPower = { value: tint.rimPower };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${RIM_UNIFORM_DECL}`)
      .replace('#include <emissivemap_fragment>', RIM_FRAGMENT);
  };
  material.customProgramCacheKey = () => FACTION_RIM_SHADER_KEY;
}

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
  clone.metalness = THREE.MathUtils.clamp(clone.metalness + tint.metalnessDelta, 0, 1);
  clone.roughness = THREE.MathUtils.clamp(clone.roughness + tint.roughnessDelta, 0, 1);
  attachFactionRim(clone, tint);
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
  const box = new THREE.Box3().setFromObject(root);
  const joints = new THREE.Box3();
  const point = new THREE.Vector3();
  let count = 0;
  root.traverse((child) => {
    if (!(child as THREE.Bone).isBone) return;
    count += 1;
    joints.expandByPoint(point.setFromMatrixPosition(child.matrixWorld));
  });
  if (count > 1 && Number.isFinite(joints.min.y)) box.union(joints);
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
