import { existsSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GEO, PIECE_TOP, pieceHeight } from '../geometry';
import {
  TILE_VARIANTS,
  getArenaMaterials,
  getFactionMaterials,
  materialsForColor,
  tileBucket,
  tileMaterialFor,
} from '../materials';
import {
  createEmberSprite,
  createEmblemTexture,
  emblemStyle,
  createFlameTexture,
  createMarbleTextures,
  createSlateTextures,
  createWoodTextures,
  createStoneTextures,
} from '../textures';

describe('engine3d · geometrías compartidas', () => {
  it('construye todas las geometrías sin valores inválidos', () => {
    for (const [name, geometry] of Object.entries(GEO)) {
      const position = (geometry as THREE.BufferGeometry).getAttribute('position');
      expect(position, `${name} sin atributo position`).toBeTruthy();
      expect(position.count, `${name} sin vértices`).toBeGreaterThan(0);
      const array = position.array as ArrayLike<number>;
      for (let index = 0; index < Math.min(array.length, 300); index += 1) {
        expect(Number.isFinite(array[index]), `${name} contiene NaN`).toBe(true);
      }
      (geometry as THREE.BufferGeometry).computeBoundingSphere();
      const sphere = (geometry as THREE.BufferGeometry).boundingSphere;
      expect(sphere?.radius ?? 0).toBeGreaterThan(0);
      expect(sphere?.radius ?? 0).toBeLessThan(20);
    }
  });

  it('declara la altura de la cúspide de cada pieza para los emblemas', () => {
    const types = ['p', 'n', 'b', 'r', 'q', 'k'] as const;
    for (const type of types) {
      expect(PIECE_TOP[type]).toBeGreaterThan(0.9);
      expect(PIECE_TOP[type]).toBeLessThan(2);
    }
    expect(PIECE_TOP.k).toBeGreaterThan(PIECE_TOP.q);
    expect(PIECE_TOP.q).toBeGreaterThan(PIECE_TOP.p);
    expect(PIECE_TOP.n).toBeGreaterThan(PIECE_TOP.r);
  });

  it('proporciona malla para cada clase de pieza', () => {
    const types = ['p', 'n', 'b', 'r', 'q', 'k'] as const;
    const heights = types.map((type) => pieceHeight(type));
    for (const height of heights) {
      expect(height).toBeGreaterThan(0.8);
      expect(height).toBeLessThan(1.6);
    }
    expect(pieceHeight('k')).toBeGreaterThan(pieceHeight('p'));
  });
});

describe('engine3d · materiales y facciones', () => {
  it('diferencia las paletas de la Orden del Alba y la Legión de Ceniza', () => {
    const dawn = getFactionMaterials('dawn');
    const ash = getFactionMaterials('ash');
    expect(dawn.steel.color.getHex()).not.toBe(ash.steel.color.getHex());
    expect(dawn.cloth.color.getHex()).not.toBe(ash.cloth.color.getHex());
    expect(dawn.gold.color.getHex()).not.toBe(ash.gold.color.getHex());
    expect(materialsForColor('w')).toBe(dawn);
    expect(materialsForColor('b')).toBe(ash);
  });

  it('mantiene los emisivos por encima del umbral de bloom', () => {
    for (const faction of ['dawn', 'ash'] as const) {
      const materials = getFactionMaterials(faction);
      expect(materials.rune.emissiveIntensity).toBeGreaterThan(1);
      expect(materials.crystal.emissiveIntensity).toBeGreaterThan(1);
      expect(materials.rune.emissive.getHex()).not.toBe(0);
    }
  });

  it('reutiliza las mismas instancias de material (caché compartida)', () => {
    expect(getFactionMaterials('dawn')).toBe(getFactionMaterials('dawn'));
    expect(getArenaMaterials()).toBe(getArenaMaterials());
  });

  it('prepara losas de piedra con relieve, rugosidad y sin neón', () => {
    const arena = getArenaMaterials();
    expect(arena.lightTile.map).toBeTruthy();
    expect(arena.lightTile.bumpMap).toBeTruthy();
    expect(arena.lightTile.roughnessMap).toBeTruthy();
    expect(arena.lightTile.bumpScale).toBeGreaterThan(0.4);
    expect(arena.lightTile.emissiveIntensity).toBe(0);
    expect(arena.darkTile.bumpScale).toBeGreaterThan(0.4);
    expect(arena.darkTile.emissiveMap).toBeTruthy();
    expect(arena.darkTile.emissiveIntensity).toBeLessThan(0.2);
    expect(arena.darkTile.emissive.b).toBeLessThanOrEqual(arena.darkTile.emissive.r);
    expect(arena.darkTile.metalness).toBeLessThan(0.35);
    expect(arena.darkTile.roughness).toBeGreaterThan(0.5);
    expect(arena.stone.map).toBeTruthy();
    expect(arena.woodRail.map).toBeTruthy();
    expect(arena.woodRail.bumpMap).toBeTruthy();
    expect(arena.bronze.metalness).toBeGreaterThan(0.8);
    expect(arena.flame.transparent).toBe(true);
    expect(arena.flame.blending).toBe(THREE.AdditiveBlending);
    for (const marker of [arena.goldRing, arena.arcaneRing, arena.crimsonRing, arena.lastMovePlate]) {
      expect(marker.blending).toBe(THREE.NormalBlending);
      expect(marker.opacity).toBeLessThan(0.6);
      expect(marker.toneMapped).toBe(false);
    }
  });

  it('reparte las casillas en variantes tonales deterministas', () => {
    const arena = getArenaMaterials();
    expect(arena.tileVariants.light).toHaveLength(TILE_VARIANTS);
    expect(arena.tileVariants.dark).toHaveLength(TILE_VARIANTS);
    expect(arena.tileVariants.light).toContain(arena.lightTile);
    expect(tileMaterialFor(true, 'a1')).toBe(tileMaterialFor(true, 'a1'));
    expect(tileMaterialFor(true, 'a1')).not.toBe(tileMaterialFor(false, 'a1'));
    const used = new Set<string>();
    for (const file of 'abcdefgh') {
      for (const rank of '12345678') {
        used.add(String(tileBucket(`${file}${rank}` as never)));
      }
    }
    expect(used.size).toBe(TILE_VARIANTS);
  });
});

describe('engine3d · texturas procedurales', () => {
  it('genera texturas de mármol con albedo, bump y rugosidad', () => {
    const textures = createMarbleTextures();
    expect(textures.albedo).toBeTruthy();
    expect(textures.bump).toBeTruthy();
    expect(textures.roughness).toBeTruthy();
  });

  it('genera la pizarra oscura con vetas y mapa emisivo de bronce', () => {
    const textures = createSlateTextures();
    expect(textures.albedo).toBeTruthy();
    expect(textures.bump).toBeTruthy();
    expect(textures.roughness).toBeTruthy();
    expect(textures.emissive).toBeTruthy();
  });

  it('genera la madera del carril con veta y relieve', () => {
    const textures = createWoodTextures();
    expect(textures.albedo).toBeTruthy();
    expect(textures.bump).toBeTruthy();
    expect(textures.roughness).toBeTruthy();
  });

  it('genera la piedra del marco y los sprites de fuego y brasa', () => {
    expect(createStoneTextures().albedo).toBeTruthy();
    expect(createFlameTexture()).toBeTruthy();
    expect(createEmberSprite()).toBeTruthy();
  });

  it('genera el medallón táctico por facción y lo reutiliza', () => {
    const dawn = createEmblemTexture('♞', 'w');
    const ash = createEmblemTexture('♞', 'b');
    expect(dawn).toBeTruthy();
    expect(dawn.image).toBeTruthy();
    expect(createEmblemTexture('♞', 'w')).toBe(dawn);
    expect(createEmblemTexture('♜', 'w')).not.toBe(dawn);
    expect(ash).not.toBe(dawn);
    expect(emblemStyle('w').plaque).not.toBe(emblemStyle('b').plaque);
    expect(emblemStyle('w').border).toBe('#c9a24c');
    expect(emblemStyle('b').border).toBe('#ff3b1f');
  });

  it('publica los mapas PBR reales y los HDRI de Poly Haven', () => {
    const textures = ['aerial_grass_rock', 'coast_sand_rocks_02', 'brown_mud_leaves_01', 'castle_brick_02_red'];
    for (const id of textures) {
      for (const map of ['diff', 'nor_gl', 'rough']) {
        const file = new URL(`../../../public/textures/${id}_${map}_512.jpg`, import.meta.url);
        expect(existsSync(file), `falta ${id}_${map}_512.jpg`).toBe(true);
        expect(statSync(file).size, `${id}_${map}_512.jpg pesa demasiado`).toBeLessThan(120_000);
      }
    }
    for (const hdri of ['kloofendal_48d_partly_cloudy_puresky_1k.hdr', 'dikhololo_night_1k.hdr']) {
      const file = new URL(`../../../public/hdri/${hdri}`, import.meta.url);
      expect(existsSync(file), `falta ${hdri}`).toBe(true);
    }
    const grass = new URL('../../../public/scenery/grass_medium_01.glb', import.meta.url);
    expect(existsSync(grass)).toBe(true);
  });

  it('no lanza sin DOM (renderizado del servidor)', () => {
    expect(typeof document).toBe('undefined');
    expect(() => createMarbleTextures()).not.toThrow();
    expect(() => getArenaMaterials()).not.toThrow();
  });
});
