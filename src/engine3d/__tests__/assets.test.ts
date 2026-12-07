import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GEO, PIECE_TOP, pieceHeight } from '../geometry';
import { getArenaMaterials, getFactionMaterials, materialsForColor } from '../materials';
import {
  createEmberSprite,
  createEmblemTexture,
  createFlameTexture,
  createMarbleTextures,
  createObsidianTextures,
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

  it('prepara materiales de losa con mapas procedurales y rugosidad', () => {
    const arena = getArenaMaterials();
    expect(arena.lightTile.map).toBeTruthy();
    expect(arena.lightTile.bumpMap).toBeTruthy();
    expect(arena.lightTile.roughnessMap).toBeTruthy();
    expect(arena.darkTile.emissiveIntensity).toBeGreaterThan(0);
    expect(arena.darkTile.emissiveMap).toBeTruthy();
    expect(arena.stone.map).toBeTruthy();
    expect(arena.flame.transparent).toBe(true);
    expect(arena.flame.blending).toBe(THREE.AdditiveBlending);
    expect(arena.arcaneRing.blending).toBe(THREE.AdditiveBlending);
    expect(arena.crimsonRing.blending).toBe(THREE.AdditiveBlending);
  });
});

describe('engine3d · texturas procedurales', () => {
  it('genera texturas de mármol con albedo, bump y rugosidad', () => {
    const textures = createMarbleTextures();
    expect(textures.albedo).toBeTruthy();
    expect(textures.bump).toBeTruthy();
    expect(textures.roughness).toBeTruthy();
  });

  it('genera texturas de obsidiana con mapa emisivo rúnico', () => {
    const textures = createObsidianTextures();
    expect(textures.albedo).toBeTruthy();
    expect(textures.emissive).toBeTruthy();
  });

  it('genera la piedra del marco y los sprites de fuego y brasa', () => {
    expect(createStoneTextures().albedo).toBeTruthy();
    expect(createFlameTexture()).toBeTruthy();
    expect(createEmberSprite()).toBeTruthy();
  });

  it('genera el emblema táctico y lo reutiliza', () => {
    const emblem = createEmblemTexture('♞', '#f0d68f');
    expect(emblem).toBeTruthy();
    expect(emblem.image).toBeTruthy();
    expect(createEmblemTexture('♞', '#f0d68f')).toBe(emblem);
    expect(createEmblemTexture('♜', '#f0d68f')).not.toBe(emblem);
  });

  it('no lanza sin DOM (renderizado del servidor)', () => {
    expect(typeof document).toBe('undefined');
    expect(() => createMarbleTextures()).not.toThrow();
    expect(() => getArenaMaterials()).not.toThrow();
  });
});
