import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { pieceScale } from '../geometry';
import { hardenMeshes, measureModelBounds, normalizeModelHeight, rootScaleFor } from '../models/modelTint';

interface GltfLike {
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
}

const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;

function splitGlb(name: string): { json: Record<string, unknown>; bin: Buffer | null } {
  const buffer = readFileSync(new URL(`../../../public/models/${name}`, import.meta.url));
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  let offset = 12;
  let json: Record<string, unknown> | null = null;
  let bin: Buffer | null = null;
  while (offset < buffer.byteLength) {
    const length = view.getUint32(offset, true);
    const type = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (type === CHUNK_JSON) {
      json = JSON.parse(new TextDecoder().decode(buffer.subarray(start, start + length)));
    }
    if (type === CHUNK_BIN) bin = buffer.subarray(start, start + length);
    offset = start + length + ((4 - (length % 4)) % 4);
  }
  if (!json) throw new Error(`${name} sin chunk JSON`);
  return { json, bin };
}

function rebuildGlb(json: Record<string, unknown>, bin: Buffer | null): ArrayBuffer {
  delete json.images;
  delete json.textures;
  delete json.samplers;
  json.materials = [{ name: 'stub', pbrMetallicRoughness: { baseColorFactor: [0.8, 0.8, 0.8, 1] } }];
  for (const mesh of (json.meshes ?? []) as { primitives?: { material?: number }[] }[]) {
    for (const primitive of mesh.primitives ?? []) primitive.material = 0;
  }

  let jsonBytes = Buffer.from(JSON.stringify(json), 'utf8');
  const jsonPad = (4 - (jsonBytes.length % 4)) % 4;
  if (jsonPad) jsonBytes = Buffer.concat([jsonBytes, Buffer.alloc(jsonPad, 0x20)]);
  const binBytes = bin ? Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]) : null;
  const total = 12 + 8 + jsonBytes.length + (binBytes ? 8 + binBytes.length : 0);
  const out = Buffer.alloc(total);

  out.writeUInt32LE(0x46546c67, 0);
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(total, 8);
  out.writeUInt32LE(jsonBytes.length, 12);
  out.writeUInt32LE(CHUNK_JSON, 16);
  jsonBytes.copy(out, 20);
  if (binBytes) {
    const offset = 20 + jsonBytes.length;
    out.writeUInt32LE(binBytes.length, offset);
    out.writeUInt32LE(CHUNK_BIN, offset + 4);
    binBytes.copy(out, offset + 8);
  }
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
}

async function loadModel(name: string): Promise<GltfLike> {
  const { json, bin } = splitGlb(name);
  const data = rebuildGlb(json, bin);
  return new Promise<GltfLike>((resolve, reject) => {
    new GLTFLoader().parse(
      data,
      '',
      (gltf) => resolve({ scene: gltf.scene, animations: gltf.animations }),
      (error) => reject(error instanceof Error ? error : new Error(String(error))),
    );
  });
}

function skinnedOf(root: THREE.Object3D): THREE.SkinnedMesh | null {
  let found: THREE.SkinnedMesh | null = null;
  root.traverse((child) => {
    if ((child as THREE.SkinnedMesh).isSkinnedMesh) found = child as THREE.SkinnedMesh;
  });
  return found;
}

function boneHeight(root: THREE.Object3D): number {
  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  root.updateMatrixWorld(true);
  root.traverse((child) => {
    if (!(child as THREE.Bone).isBone) return;
    box.expandByPoint(point.setFromMatrixPosition(child.matrixWorld));
  });
  return box.getSize(new THREE.Vector3()).y;
}

const MODELS = [
  { file: 'pawn.glb', type: 'p' as const },
  { file: 'king.glb', type: 'k' as const },
  { file: 'bishop.glb', type: 'b' as const },
  { file: 'knight.glb', type: 'n' as const },
  { file: 'queen.glb', type: 'q' as const },
  { file: 'rook.glb', type: 'r' as const },
];

describe('engine3d · escala real de los .glb publicados', () => {
  for (const { file, type } of MODELS) {
    it(`${file} se normaliza a la altura de tablero sin volverse diminuto ni gigante`, async () => {
      const gltf = await loadModel(file);
      const instance = cloneSkeleton(gltf.scene);

      expect(skinnedOf(instance)).not.toBeNull();
      expect(boneHeight(instance)).toBeGreaterThan(1.2);

      const before = measureModelBounds(instance).getSize(new THREE.Vector3()).y;
      expect(before).toBeGreaterThan(1.2);
      expect(before).toBeLessThan(2.6);

      hardenMeshes(instance);
      expect(skinnedOf(instance)?.frustumCulled).toBe(false);

      const scale = normalizeModelHeight(instance);
      expect(scale).toBeGreaterThan(0.4);
      expect(scale).toBeLessThan(2.5);

      const settled = measureModelBounds(instance);
      expect(settled.getSize(new THREE.Vector3()).y).toBeCloseTo(1.35, 1);
      expect(settled.min.y).toBeGreaterThan(-0.08);
      expect(settled.min.y).toBeLessThan(0.08);

      const joints = boneHeight(instance);
      expect(joints).toBeGreaterThan(1.05);
      expect(joints).toBeLessThan(1.6);

      const world = settled.getSize(new THREE.Vector3()).y * pieceScale(type) * 0.82;
      expect(world).toBeGreaterThan(0.55);
      expect(world).toBeLessThan(1.45);
      expect(world).toBeCloseTo(1.35 * rootScaleFor(type), 2);
    });
  }

  it('los seis modelos conservan sus cuatro clips', async () => {
    for (const { file } of MODELS) {
      const gltf = await loadModel(file);
      const names = gltf.animations.map((clip) => clip.name.toLowerCase());
      expect(names).toEqual(expect.arrayContaining(['idle', 'walk', 'attack', 'death']));
    }
  });
});
