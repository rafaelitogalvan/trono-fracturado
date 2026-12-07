import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { squareToWorld } from '../boardLayout';
import { ModelBoundary } from '../models/ModelBoundary';
import { ModelPiece } from '../ModelPiece';
import { fadeOutAction, startAction, startIdle, stopMixer } from '../models/modelActions';
import { modelAvailability } from '../models/modelRegistry';
import {
  FACTION_RIM_SHADER_KEY,
  FACTION_TINT,
  MIXAMO_FALLBACK_SCALE,
  MODEL_FORWARD_YAW,
  MODEL_TARGET_HEIGHT,
  applyFactionTint,
  hardenMeshes,
  idlePhase,
  measureModelBounds,
  normalizeModelHeight,
  pieceYaw,
  tintMaterial,
} from '../models/modelTint';

function meshAt(height: number, material?: THREE.Material): THREE.Mesh {
  const geometry = new THREE.BoxGeometry(0.5, height, 0.5);
  const mesh = new THREE.Mesh(geometry, material ?? new THREE.MeshStandardMaterial());
  mesh.position.y = height / 2;
  return mesh;
}

function actionFor(name: string, duration: number, loopName: string): THREE.AnimationAction {
  const track = new THREE.VectorKeyframeTrack(`${loopName}.position`, [0, duration], [0, 0, 0, 0, 1, 0]);
  const clip = new THREE.AnimationClip(name, duration, [track]);
  const mixer = new THREE.AnimationMixer(new THREE.Object3D());
  return mixer.clipAction(clip);
}

describe('engine3d · cargador de modelos .glb', () => {
  it('tinta una copia del material conservando la textura del modelo', () => {
    const map = new THREE.Texture();
    const original = new THREE.MeshStandardMaterial({ map, color: new THREE.Color('#ffffff') });
    const tinted = tintMaterial(original, 'b') as THREE.MeshStandardMaterial;

    expect(tinted).not.toBe(original);
    expect(tinted.map).toBe(map);
    expect(tinted.color.getHex()).toBe(FACTION_TINT.b.color.getHex());
    expect(tinted.emissive.getHex()).toBe(FACTION_TINT.b.emissive.getHex());
    expect(tinted.emissiveIntensity).toBeCloseTo(FACTION_TINT.b.emissiveIntensity, 5);
    expect(tinted.metalness).toBeCloseTo(original.metalness + FACTION_TINT.b.metalnessDelta, 5);
    expect(tinted.roughness).toBeCloseTo(original.roughness + FACTION_TINT.b.roughnessDelta, 5);
    expect(original.color.getHex()).toBe(0xffffff);
    expect(original.emissiveIntensity).toBe(1);
    expect(original.metalness).toBe(0);
    expect(original.roughness).toBe(1);
  });

  it('el Alba sube metalness y baja roughness frente a la Ceniza', () => {
    const base = new THREE.MeshStandardMaterial({ metalness: 0.2, roughness: 0.8 });
    const dawn = tintMaterial(base, 'w') as THREE.MeshStandardMaterial;
    const ash = tintMaterial(base, 'b') as THREE.MeshStandardMaterial;

    expect(dawn.metalness).toBeCloseTo(0.38, 5);
    expect(dawn.roughness).toBeCloseTo(0.68, 5);
    expect(ash.metalness).toBeCloseTo(0.34, 5);
    expect(ash.roughness).toBeCloseTo(0.75, 5);
    expect(dawn.color.getHex()).not.toBe(ash.color.getHex());
    const brightness = (color: THREE.Color) => color.r + color.g + color.b;
    expect(brightness(dawn.color)).toBeGreaterThan(brightness(ash.color) * 3);
    expect(ash.emissiveIntensity).toBeLessThanOrEqual(0.1);
  });

  it('inyecta el fresnel de facci\u00f3n en el shader del material clonado', () => {
    const base = new THREE.MeshStandardMaterial();
    const tinted = tintMaterial(base, 'b') as THREE.MeshStandardMaterial;
    const fragmentShader = [
      '#include <common>',
      '#include <emissivemap_fragment>',
    ].join('\n');
    const shader = { uniforms: {} as Record<string, { value: unknown }>, fragmentShader };

    tinted.onBeforeCompile(shader as never, null as never);

    expect(shader.fragmentShader).toContain('uniform vec3 uRimColor;');
    expect(shader.fragmentShader).toContain('totalEmissiveRadiance += uRimColor');
    expect(shader.fragmentShader).toContain('normalize(vViewPosition)');
    expect((shader.uniforms.uRimIntensity.value as number)).toBeCloseTo(FACTION_TINT.b.rimIntensity, 5);
    expect((shader.uniforms.uRimColor.value as THREE.Color).getHex()).toBe(FACTION_TINT.b.rimColor.getHex());
    expect(tinted.customProgramCacheKey()).toBe(FACTION_RIM_SHADER_KEY);
    expect(base.customProgramCacheKey()).not.toBe(FACTION_RIM_SHADER_KEY);

    const dawn = tintMaterial(base, 'w') as THREE.MeshStandardMaterial;
    const dawnShader = { uniforms: {} as Record<string, { value: unknown }>, fragmentShader };
    dawn.onBeforeCompile(dawnShader as never, null as never);
    expect((dawnShader.uniforms.uRimIntensity.value as number)).toBeCloseTo(FACTION_TINT.w.rimIntensity, 5);
    expect(dawn.customProgramCacheKey()).toBe(FACTION_RIM_SHADER_KEY);
  });

  it('aplica el tinte a todos los nodos del esqueleto y activa sombras', () => {
    const root = new THREE.Group();
    const single = meshAt(1);
    const multi = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [
      new THREE.MeshStandardMaterial(),
      new THREE.MeshBasicMaterial(),
    ]);
    root.add(single);
    root.add(multi);

    applyFactionTint(root, 'w');

    expect(single.castShadow).toBe(true);
    expect(single.receiveShadow).toBe(true);
    const materials = single.material as THREE.MeshStandardMaterial;
    expect(materials.emissive.getHex()).toBe(FACTION_TINT.w.emissive.getHex());
    const array = multi.material as THREE.Material[];
    expect(Array.isArray(array)).toBe(true);
    expect(array).toHaveLength(2);
    expect((array[0] as THREE.MeshStandardMaterial).emissive.getHex()).toBe(FACTION_TINT.w.emissive.getHex());
  });

  it('normaliza la altura del modelo y lo asienta sobre la losa', () => {
    const root = new THREE.Group();
    root.add(meshAt(1.777));

    const scale = normalizeModelHeight(root);

    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    box.getSize(size);
    expect(scale).toBeCloseTo(MODEL_TARGET_HEIGHT / 1.777, 4);
    expect(size.y).toBeCloseTo(MODEL_TARGET_HEIGHT, 3);
    expect(box.min.y).toBeCloseTo(0, 4);
  });

  it('respeta una altura objetivo explícita y nunca devuelve una escala nula', () => {
    const root = new THREE.Group();
    root.add(meshAt(2));
    normalizeModelHeight(root, 1);
    expect(new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()).y).toBeCloseTo(1, 4);

    const flat = new THREE.Group();
    flat.add(meshAt(0));
    const fallback = normalizeModelHeight(flat, 1);
    expect(fallback).toBe(MIXAMO_FALLBACK_SCALE);
    expect(Number.isFinite(fallback)).toBe(true);
    expect(flat.scale.x).toBeGreaterThan(0);

    const other = new THREE.Group();
    other.add(meshAt(0));
    expect(normalizeModelHeight(other, 1, 0.5)).toBe(0.5);
  });

  it('une la caja de la malla con la de los huesos para medir la figura', () => {
    const root = new THREE.Group();
    root.add(meshAt(1));
    const low = new THREE.Bone();
    const high = new THREE.Bone();
    high.position.set(0, 3, 0);
    root.add(low, high);

    const measured = measureModelBounds(root);
    expect(measured.min.y).toBeCloseTo(0, 4);
    expect(measured.max.y).toBeCloseTo(3, 4);

    const scale = normalizeModelHeight(root);
    expect(scale).toBeCloseTo(1.35 / 3, 4);

    const settled = measureModelBounds(root);
    expect(settled.getSize(new THREE.Vector3()).y).toBeCloseTo(1.35, 3);
    expect(settled.min.y).toBeCloseTo(0, 4);
  });

  it('mide solo la malla cuando el modelo no trae esqueleto', () => {
    const root = new THREE.Group();
    root.add(meshAt(2));
    expect(measureModelBounds(root).getSize(new THREE.Vector3()).y).toBeCloseTo(2, 4);
    expect(measureModelBounds(root).min.y).toBeCloseTo(0, 4);
  });

  it('desactiva el frustum culling del rig para que no desaparezca al mover la cámara', () => {
    const root = new THREE.Group();
    const plain = meshAt(1);
    const skeleton = new THREE.Skeleton([new THREE.Bone()]);
    const skinned = new THREE.SkinnedMesh(new THREE.BoxGeometry(0.4, 1.6, 0.4), new THREE.MeshStandardMaterial());
    skinned.add(new THREE.Bone());
    skinned.bind(skeleton);
    root.add(plain);
    root.add(skinned);

    const hardened = hardenMeshes(root);

    expect(hardened).toBe(2);
    expect(plain.frustumCulled).toBe(false);
    expect(skinned.frustumCulled).toBe(false);
    expect(skinned.castShadow).toBe(true);
    expect(skinned.receiveShadow).toBe(true);
    applyFactionTint(root, 'b');
    expect(skinned.frustumCulled).toBe(false);
  });

  it('orienta cada facción hacia el centro del tablero', () => {
    expect(Math.abs(pieceYaw('w') - pieceYaw('b'))).toBeCloseTo(Math.PI, 6);

    for (const color of ['w', 'b'] as const) {
      const home = squareToWorld(color === 'w' ? 'e1' : 'e8');
      const forward = new THREE.Vector3(0, 0, 1)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), pieceYaw(color) + MODEL_FORWARD_YAW);
      expect(Math.abs(forward.z)).toBeCloseTo(1, 6);
      expect(Math.sign(forward.z)).toBe(-Math.sign(home.z));
      const towardCenter = new THREE.Vector3(-home.x, 0, -home.z).normalize();
      expect(forward.dot(towardCenter)).toBeGreaterThan(0.98);
    }
  });

  it('desfasa el ciclo idle para que no respire al unísono', () => {
    expect(idlePhase(2, () => 0.25)).toBeCloseTo(0.5, 6);
    expect(idlePhase(2, () => 0)).toBe(0);
    expect(idlePhase(0)).toBe(0);
    const phase = idlePhase(2.4);
    expect(phase).toBeGreaterThanOrEqual(0);
    expect(phase).toBeLessThan(2.4);
  });

  it('dispara attack y death una sola vez y los congela en el último fotograma', () => {
    for (const name of ['attack', 'death'] as const) {
      const action = actionFor(name, 1.2, 'root');
      startAction(action, name);
      expect(action.loop).toBe(THREE.LoopOnce);
      expect(action.clampWhenFinished).toBe(true);
      expect(action.repetitions).toBe(1);
      expect(action.enabled).toBe(true);
    }
  });

  it('mantiene walk e idle en bucle con desfase aleatorio', () => {
    const walk = actionFor('walk', 1, 'root');
    startAction(walk, 'walk');
    expect(walk.loop).toBe(THREE.LoopRepeat);
    expect(walk.clampWhenFinished).toBe(false);
    expect(walk.repetitions).toBe(Infinity);

    const idle = actionFor('idle', 2, 'root');
    startIdle(idle);
    expect(idle.loop).toBe(THREE.LoopRepeat);
    expect(idle.clampWhenFinished).toBe(false);
    expect(idle.time).toBeGreaterThanOrEqual(0);
    expect(idle.time).toBeLessThan(2);
  });

  it('detiene las acciones al desmontar la pieza', () => {
    const action = actionFor('idle', 1, 'root');
    startIdle(action);
    expect(action.isRunning()).toBe(true);
    fadeOutAction(action);
    stopMixer(action.getMixer());
    expect(action.isRunning()).toBe(false);
  });

  it('muestra el respaldo esculpido cuando el hijo lanza un error', async () => {
    const onError = vi.fn();
    function Explodes(): never {
      throw new Error('glb corrupto');
    }
    const renderer = await ReactThreeTestRenderer.create(
      <ModelBoundary onError={onError} fallback={<mesh name="sculpted-fallback" />}>
        <Explodes />
      </ModelBoundary>,
    );
    expect(renderer.scene.findAll((node) => node.props.name === 'sculpted-fallback')).toHaveLength(1);
    expect(onError).toHaveBeenCalledTimes(1);
    await renderer.unmount();
  });

  it('renderiza los hijos cuando la carga va bien', async () => {
    const onError = vi.fn();
    const renderer = await ReactThreeTestRenderer.create(
      <ModelBoundary onError={onError} fallback={<mesh name="sculpted-fallback" />}>
        <mesh name="loaded-model" />
      </ModelBoundary>,
    );
    expect(renderer.scene.findAll((node) => node.props.name === 'loaded-model')).toHaveLength(1);
    expect(renderer.scene.findAll((node) => node.props.name === 'sculpted-fallback')).toHaveLength(0);
    expect(onError).not.toHaveBeenCalled();
    await renderer.unmount();
  });

  it('no monta nada cuando el tipo está marcado como ausente', async () => {
    modelAvailability.reset();
    modelAvailability.markAbsent('r');
    const renderer = await ReactThreeTestRenderer.create(
      <ModelPiece type="r" color="b" fallback={<mesh name="sculpted-fallback" />} />,
    );
    expect(renderer.scene.findAll((node) => node.props.name === 'sculpted-fallback')).toHaveLength(0);
    expect(renderer.scene.findAll((node) => node.props.name === 'model-r-b')).toHaveLength(0);
    modelAvailability.reset();
    await renderer.unmount();
  });

  it('intenta cargar mientras el sondeo es inconcluso', () => {
    modelAvailability.reset();
    expect(modelAvailability.statusOf('p')).toBe('unknown');
    expect(modelAvailability.isMissing('p')).toBe(false);
    expect(modelAvailability.isLoadable('p')).toBe(true);
    expect(modelAvailability.probeDone).toBe(false);
  });

  it('marca ausente tras un fallo real de carga y deja de reintentar', () => {
    modelAvailability.reset();
    modelAvailability.markAbsent('k');
    expect(modelAvailability.isMissing('k')).toBe(true);
    expect(modelAvailability.isLoadable('k')).toBe(false);
    expect(modelAvailability.isAvailable('k')).toBe(false);
    modelAvailability.markPresent('k');
    expect(modelAvailability.isAvailable('k')).toBe(true);
    expect(modelAvailability.isLoadable('k')).toBe(true);
    modelAvailability.reset();
  });
});
