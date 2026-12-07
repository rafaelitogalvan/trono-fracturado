import * as THREE from 'three';
import type { FactionId, PieceColor } from '../core/types';
import {
  createEmberSprite,
  createFlameTexture,
  createMarbleTextures,
  createObsidianTextures,
  createStoneTextures,
} from './textures';

export interface FactionMaterials {
  steel: THREE.MeshStandardMaterial;
  steelDark: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  cloth: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  cape: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  rune: THREE.MeshStandardMaterial;
  crystal: THREE.MeshStandardMaterial;
  eye: THREE.MeshBasicMaterial;
  pedestal: THREE.MeshStandardMaterial;
  pedestalRing: THREE.MeshStandardMaterial;
}

const factionCache = new Map<FactionId, FactionMaterials>();

function standard(color: string, metalness: number, roughness: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

function buildFaction(faction: FactionId): FactionMaterials {
  if (faction === 'dawn') {
    return {
      steel: standard('#dfe4ea', 0.94, 0.24),
      steelDark: standard('#98a2ae', 0.9, 0.38),
      gold: standard('#dcb662', 1, 0.26),
      cloth: standard('#f2e9d6', 0.02, 0.84),
      leather: standard('#7b6448', 0.05, 0.72),
      cape: new THREE.MeshStandardMaterial({ color: '#3c548c', metalness: 0.04, roughness: 0.78, side: THREE.DoubleSide }),
      iron: standard('#4a4a54', 0.86, 0.5),
      wood: standard('#6b4a2c', 0.02, 0.88),
      rune: new THREE.MeshStandardMaterial({
        color: '#ffe6a8',
        emissive: new THREE.Color('#ffd98a'),
        emissiveIntensity: 1.25,
        metalness: 0.2,
        roughness: 0.3,
      }),
      crystal: new THREE.MeshStandardMaterial({
        color: '#cfe0ff',
        emissive: new THREE.Color('#8fb4ff'),
        emissiveIntensity: 1.5,
        metalness: 0.1,
        roughness: 0.12,
      }),
      eye: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd98a).multiplyScalar(1.7) }),
      pedestal: standard('#efe4c8', 0.18, 0.42),
      pedestalRing: standard('#8a6a35', 0.92, 0.38),
    };
  }
  return {
    steel: standard('#37343d', 0.88, 0.48),
    steelDark: standard('#1d1a22', 0.82, 0.62),
    gold: standard('#a8622f', 0.92, 0.44),
    cloth: standard('#6d1320', 0.04, 0.88),
    leather: standard('#2b1e1a', 0.08, 0.8),
    cape: new THREE.MeshStandardMaterial({ color: '#43090f', metalness: 0.05, roughness: 0.82, side: THREE.DoubleSide }),
    iron: standard('#2a262c', 0.85, 0.55),
    wood: standard('#3a2618', 0.02, 0.9),
    rune: new THREE.MeshStandardMaterial({
      color: '#ffb08a',
      emissive: new THREE.Color('#ff5a2b'),
      emissiveIntensity: 2,
      metalness: 0.25,
      roughness: 0.35,
    }),
    crystal: new THREE.MeshStandardMaterial({
      color: '#ff9d7a',
      emissive: new THREE.Color('#ff4d2d'),
      emissiveIntensity: 2.6,
      metalness: 0.15,
      roughness: 0.15,
    }),
    eye: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff5a2b).multiplyScalar(1.9) }),
    pedestal: standard('#221c26', 0.32, 0.36),
    pedestalRing: standard('#9c4d2c', 0.88, 0.42),
  };
}

export function getFactionMaterials(faction: FactionId): FactionMaterials {
  const cached = factionCache.get(faction);
  if (cached) return cached;
  const created = buildFaction(faction);
  factionCache.set(faction, created);
  return created;
}

export function materialsForColor(color: PieceColor): FactionMaterials {
  return getFactionMaterials(color === 'w' ? 'dawn' : 'ash');
}

export interface ArenaMaterials {
  lightTile: THREE.MeshStandardMaterial;
  darkTile: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  merlon: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  flame: THREE.MeshBasicMaterial;
  ember: THREE.MeshBasicMaterial;
  goldRing: THREE.MeshBasicMaterial;
  arcaneRing: THREE.MeshBasicMaterial;
  crimsonRing: THREE.MeshBasicMaterial;
  runeFloor: THREE.MeshStandardMaterial;
  lastMovePlate: THREE.MeshBasicMaterial;
  fog: THREE.Color;
}

let arenaCache: ArenaMaterials | null = null;

function tileMaterial(
  textures: ReturnType<typeof createMarbleTextures>,
  options: { metalness: number; roughness: number; emissiveIntensity: number },
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    map: textures.albedo,
    bumpMap: textures.bump,
    bumpScale: 0.35,
    roughnessMap: textures.roughness,
    emissiveMap: textures.emissive,
    emissive: new THREE.Color('#8a7dff'),
    emissiveIntensity: options.emissiveIntensity,
    metalness: options.metalness,
    roughness: options.roughness,
  });
  return material;
}

export function getArenaMaterials(): ArenaMaterials {
  if (arenaCache) return arenaCache;
  const marble = createMarbleTextures();
  const obsidian = createObsidianTextures();
  const stone = createStoneTextures();

  const stoneMaterial = new THREE.MeshStandardMaterial({
    map: stone.albedo,
    bumpMap: stone.bump,
    bumpScale: 0.5,
    roughness: 0.92,
    metalness: 0.04,
    color: '#b9b0a6',
  });

  arenaCache = {
    lightTile: tileMaterial(marble, { metalness: 0.08, roughness: 0.62, emissiveIntensity: 0 }),
    darkTile: tileMaterial(obsidian, { metalness: 0.42, roughness: 0.38, emissiveIntensity: 0.55 }),
    stone: stoneMaterial,
    merlon: stoneMaterial.clone(),
    iron: standard('#2a262c', 0.85, 0.52),
    wood: standard('#3a2418', 0.02, 0.9),
    flame: new THREE.MeshBasicMaterial({
      map: createFlameTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: new THREE.Color(0xffb066).multiplyScalar(2.6),
      side: THREE.DoubleSide,
    }),
    ember: new THREE.MeshBasicMaterial({
      map: createEmberSprite(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: new THREE.Color(0xffc38a).multiplyScalar(2.2),
    }),
    goldRing: new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffd98a).multiplyScalar(1.9),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    arcaneRing: new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x7f9dff).multiplyScalar(2.1),
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    crimsonRing: new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xff3b3b).multiplyScalar(2.3),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    runeFloor: new THREE.MeshStandardMaterial({
      color: '#1a1520',
      emissive: new THREE.Color('#4b3f8f'),
      emissiveIntensity: 0.35,
      metalness: 0.6,
      roughness: 0.4,
    }),
    lastMovePlate: new THREE.MeshBasicMaterial({
      color: '#ffd98a',
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    fog: new THREE.Color('#08060c'),
  };
  return arenaCache;
}

const BASE_ACCENT: Record<FactionId, string> = { dawn: '#ffd98a', ash: '#ff5a2b' };

export function applyCosmeticAccent(faction: FactionId, accent: string | null): void {
  const materials = getFactionMaterials(faction);
  const target = new THREE.Color(accent ?? BASE_ACCENT[faction]);
  materials.rune.emissive.copy(target);
  materials.rune.color.copy(target).lerp(new THREE.Color('#ffffff'), 0.25);
  materials.rune.emissiveIntensity = accent ? 1.7 : 1.25;
  materials.crystal.emissive.copy(target);
  materials.eye.color.copy(target).multiplyScalar(1.7);
  materials.rune.needsUpdate = true;
  materials.crystal.needsUpdate = true;
  materials.eye.needsUpdate = true;
}
