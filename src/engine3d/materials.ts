import * as THREE from 'three';
import type { FactionId, PieceColor } from '../core/types';
import type { BoardSquare } from '../core/types';
import {
  createEmberSprite,
  createFlameTexture,
  createMarbleTextures,
  createSlateTextures,
  createStoneTextures,
  createWoodTextures,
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
  tileVariants: { light: THREE.MeshStandardMaterial[]; dark: THREE.MeshStandardMaterial[] };
  stone: THREE.MeshStandardMaterial;
  stoneCarved: THREE.MeshStandardMaterial;
  merlon: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  bronze: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  woodRail: THREE.MeshStandardMaterial;
  coal: THREE.MeshStandardMaterial;
  emberGlow: THREE.MeshBasicMaterial;
  flame: THREE.MeshBasicMaterial;
  ember: THREE.MeshBasicMaterial;
  goldRing: THREE.MeshBasicMaterial;
  arcaneRing: THREE.MeshBasicMaterial;
  crimsonRing: THREE.MeshBasicMaterial;
  runeFloor: THREE.MeshStandardMaterial;
  lastMovePlate: THREE.MeshBasicMaterial;
  fog: THREE.Color;
}

export const TILE_VARIANTS = 5;
const TILE_TONE_SPREAD = 0.07;

export function tileBucket(square: BoardSquare): number {
  let hash = 2166136261;
  for (let index = 0; index < square.length; index += 1) {
    hash ^= square.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % TILE_VARIANTS;
}

export function tileMiddleVariant(): number {
  return (TILE_VARIANTS - 1) / 2;
}

function tonalVariants(base: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial[] {
  const middle = tileMiddleVariant();
  return Array.from({ length: TILE_VARIANTS }, (_, index) => {
    if (index === middle) return base;
    const material = base.clone();
    const tone = 1 + ((index - middle) / middle) * TILE_TONE_SPREAD;
    material.color.multiplyScalar(tone);
    material.roughness = Math.min(1, Math.max(0.25, base.roughness + (index - middle) * 0.014));
    material.bumpScale = base.bumpScale + (index - middle) * 0.02;
    return material;
  });
}

export function tileMaterialFor(light: boolean, square: BoardSquare): THREE.MeshStandardMaterial {
  const arena = getArenaMaterials();
  const variants = light ? arena.tileVariants.light : arena.tileVariants.dark;
  return variants[tileBucket(square)] ?? (light ? arena.lightTile : arena.darkTile);
}

let arenaCache: ArenaMaterials | null = null;

function tileMaterial(
  textures: ReturnType<typeof createMarbleTextures>,
  options: {
    metalness: number;
    roughness: number;
    emissiveIntensity: number;
    emissive: string;
    bumpScale: number;
  },
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: textures.albedo,
    bumpMap: textures.bump,
    bumpScale: options.bumpScale,
    roughnessMap: textures.roughness,
    emissiveMap: textures.emissive,
    emissive: new THREE.Color(options.emissive),
    emissiveIntensity: options.emissiveIntensity,
    metalness: options.metalness,
    roughness: options.roughness,
  });
}

export function getArenaMaterials(): ArenaMaterials {
  if (arenaCache) return arenaCache;
  const marble = createMarbleTextures();
  const slate = createSlateTextures();
  const stone = createStoneTextures();
  const wood = createWoodTextures();

  const stoneMaterial = new THREE.MeshStandardMaterial({
    map: stone.albedo,
    bumpMap: stone.bump,
    bumpScale: 0.55,
    roughness: 0.9,
    metalness: 0.05,
    color: '#b8ada0',
  });
  const carvedStone = stoneMaterial.clone();
  carvedStone.color.set('#cfc2b0');
  carvedStone.roughness = 0.84;

  const lightVariants = tonalVariants(
    tileMaterial(marble, {
      metalness: 0.04,
      roughness: 0.76,
      emissiveIntensity: 0,
      emissive: '#000000',
      bumpScale: 0.6,
    }),
  );
  const darkVariants = tonalVariants(
    tileMaterial(slate, {
      metalness: 0.24,
      roughness: 0.68,
      emissiveIntensity: 0.12,
      emissive: '#6b4a24',
      bumpScale: 0.7,
    }),
  );

  arenaCache = {
    lightTile: lightVariants[Math.floor(tileMiddleVariant())],
    darkTile: darkVariants[Math.floor(tileMiddleVariant())],
    tileVariants: { light: lightVariants, dark: darkVariants },
    stone: stoneMaterial,
    merlon: stoneMaterial.clone(),
    stoneCarved: carvedStone,
    iron: standard('#2a262c', 0.85, 0.52),
    bronze: standard('#8a6632', 0.86, 0.34),
    wood: standard('#3a2418', 0.02, 0.9),
    woodRail: new THREE.MeshStandardMaterial({
      map: wood.albedo,
      bumpMap: wood.bump,
      bumpScale: 0.4,
      roughnessMap: wood.roughness,
      roughness: 0.74,
      metalness: 0.04,
      color: '#8d7464',
    }),
    coal: standard('#191411', 0.08, 0.96),
    emberGlow: new THREE.MeshBasicMaterial({ color: '#ff8a3c', toneMapped: true }),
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
      color: new THREE.Color('#e4c078'),
      transparent: true,
      toneMapped: false,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    arcaneRing: new THREE.MeshBasicMaterial({
      color: new THREE.Color('#7ea6d8'),
      transparent: true,
      toneMapped: false,
      opacity: 0.29,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    crimsonRing: new THREE.MeshBasicMaterial({
      color: new THREE.Color('#c0503c'),
      transparent: true,
      toneMapped: false,
      opacity: 0.36,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    runeFloor: new THREE.MeshStandardMaterial({
      color: '#1a1520',
      emissive: new THREE.Color('#4b3f8f'),
      emissiveIntensity: 0.35,
      metalness: 0.6,
      roughness: 0.4,
    }),
    lastMovePlate: new THREE.MeshBasicMaterial({
      color: '#d8b878',
      transparent: true,
      toneMapped: false,
      opacity: 0.1,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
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
