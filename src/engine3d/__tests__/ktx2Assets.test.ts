import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const MODELS = ['pawn.glb', 'rook.glb', 'knight.glb', 'bishop.glb', 'queen.glb', 'king.glb'];
const MAX_MODEL_BYTES = 3_200_000;
const MAX_TOTAL_BYTES = 9_000_000;

function glbJson(name: string): Record<string, unknown> {
  const buffer = readFileSync(new URL(`../../../public/models/${name}`, import.meta.url));
  const jsonLength = buffer.readUInt32LE(12);
  return JSON.parse(buffer.subarray(20, 20 + jsonLength).toString('utf8')) as Record<string, unknown>;
}

describe('engine3d · texturas KTX2/Basis en los modelos publicados', () => {
  it('publica el transcoder Basis junto al resto de assets', () => {
    for (const file of ['basis_transcoder.js', 'basis_transcoder.wasm']) {
      const url = new URL(`../../../public/basis/${file}`, import.meta.url);
      expect(statSync(url).size, `${file} vacío`).toBeGreaterThan(10_000);
    }
  });

  for (const model of MODELS) {
    it(`${model} viaja en KTX2 conservando esqueleto y clips`, () => {
      const json = glbJson(model);
      const required = (json.extensionsRequired ?? []) as string[];
      const used = (json.extensionsUsed ?? []) as string[];
      expect(required).toContain('KHR_texture_basisu');
      expect(used).not.toContain('EXT_texture_webp');

      const images = (json.images ?? []) as { mimeType?: string }[];
      expect(images.length).toBeGreaterThan(0);
      for (const image of images) expect(image.mimeType).toBe('image/ktx2');

      const skins = (json.skins ?? []) as { joints: number[] }[];
      expect(skins).toHaveLength(1);
      expect(skins[0].joints.length).toBeGreaterThan(30);

      const animations = (json.animations ?? []) as { name?: string }[];
      expect(animations.map((clip) => clip.name)).toEqual(['idle', 'walk', 'attack', 'death']);

      const size = statSync(new URL(`../../../public/models/${model}`, import.meta.url)).size;
      expect(size).toBeLessThan(MAX_MODEL_BYTES);
    });
  }

  it('mantiene el pack de personajes por debajo del presupuesto', () => {
    const total = MODELS.reduce(
      (sum, model) => sum + statSync(new URL(`../../../public/models/${model}`, import.meta.url)).size,
      0,
    );
    expect(total).toBeLessThan(MAX_TOTAL_BYTES);
  });
});
