import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PIECE_TYPES, missingAnimations, modelPath, resolveClipName } from '../models/pieceModels';
import { MODEL_TARGET_HEIGHT, FACTION_TINT } from '../models/modelTint';

interface GltfNode {
  name?: string;
  mesh?: number;
  children?: number[];
}

interface GltfJson {
  asset?: { version?: string };
  nodes?: GltfNode[];
  meshes?: { primitives?: { material?: number }[] }[];
  materials?: { name?: string }[];
  skins?: { joints?: number[] }[];
  animations?: { name?: string; channels?: unknown[] }[];
}

const GLB_MAGIC = 0x46546c67;
const CHUNK_JSON = 0x4e4f534a;

function readGlb(name: string): { json: GltfJson; byteLength: number } {
  const buffer = readFileSync(new URL(`../../../public/models/${name}`, import.meta.url));
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  expect(view.getUint32(0, true), `${name} no es un contenedor glTF`).toBe(GLB_MAGIC);
  expect(view.getUint32(4, true), `${name} no es glTF 2.0`).toBe(2);
  expect(view.getUint32(8, true)).toBe(buffer.byteLength);

  let offset = 12;
  let json: GltfJson | null = null;
  while (offset < buffer.byteLength) {
    const length = view.getUint32(offset, true);
    const type = view.getUint32(offset + 4, true);
    if (type === CHUNK_JSON) {
      json = JSON.parse(new TextDecoder().decode(buffer.subarray(offset + 8, offset + 8 + length)));
    }
    offset += 8 + length + ((4 - (length % 4)) % 4);
  }
  expect(json, `${name} no contiene el chunk JSON`).not.toBeNull();
  return { json: json as GltfJson, byteLength: buffer.byteLength };
}

const PUBLISHED = ['pawn', 'king', 'bishop', 'knight', 'queen', 'rook'] as const;

const TYPE_BY_NAME: Record<(typeof PUBLISHED)[number], 'p' | 'k' | 'b' | 'n' | 'q' | 'r'> = {
  pawn: 'p',
  king: 'k',
  bishop: 'b',
  knight: 'n',
  queen: 'q',
  rook: 'r',
};

describe('engine3d · modelos .glb publicados', () => {
  it('cada archivo publicado está en la ruta que espera el cargador', () => {
    for (const name of PUBLISHED) {
      expect(modelPath(TYPE_BY_NAME[name])).toBe(`/models/${name}.glb`);
    }
    expect(PIECE_TYPES).toEqual(['p', 'r', 'n', 'b', 'q', 'k']);
  });

  for (const name of PUBLISHED) {
    it(`${name}.glb expone esqueleto, mallas y los cuatro clips`, () => {
      const { json, byteLength } = readGlb(`${name}.glb`);

      expect(json.asset?.version).toBe('2.0');
      expect(byteLength).toBeGreaterThan(1024);

      const skin = json.skins?.[0];
      expect(skin?.joints?.length ?? 0).toBeGreaterThan(20);

      const skinned = (json.nodes ?? []).filter((node) => node.mesh !== undefined);
      expect(skinned.length).toBeGreaterThan(0);
      const materialsUsed = new Set(
        skinned.flatMap((node) =>
          (json.meshes?.[node.mesh ?? 0]?.primitives ?? []).map((primitive) => primitive.material),
        ),
      );
      expect(materialsUsed.size).toBeGreaterThan(0);
      expect(json.materials?.some((material) => Boolean(material.name))).toBe(true);

      const clips = (json.animations ?? []).map((animation) => animation.name ?? '');
      for (const wanted of ['idle', 'walk', 'attack', 'death'] as const) {
        expect(resolveClipName(clips, wanted), `${name}.glb no tiene clip ${wanted}`).not.toBeNull();
      }
      expect(missingAnimations(clips).every((animation) => animation === 'hit')).toBe(true);
      for (const animation of json.animations ?? []) {
        expect(animation.channels?.length ?? 0).toBeGreaterThan(0);
      }
    });
  }

  it('las seis clases tienen su modelo publicado', () => {
    const published = new Set<string>(PUBLISHED);
    const pending = PIECE_TYPES.filter(
      (type) => !published.has(modelPath(type).replace('/models/', '').replace('.glb', '')),
    );
    expect(pending).toEqual([]);
    expect(published.size).toBe(6);
  });

  it('la normalización y el tinte de facción comparten contrato numérico', () => {
    expect(MODEL_TARGET_HEIGHT).toBeGreaterThan(1);
    expect(MODEL_TARGET_HEIGHT).toBeLessThan(2);
    expect(FACTION_TINT.w.color.getHex()).not.toBe(FACTION_TINT.b.color.getHex());
    expect(FACTION_TINT.b.emissiveIntensity).toBeLessThanOrEqual(0.1);
    expect(FACTION_TINT.w.emissiveIntensity).toBeGreaterThan(FACTION_TINT.b.emissiveIntensity);
    expect(FACTION_TINT.b.color.getHex()).toBe(0x3b3840);
  });
});
