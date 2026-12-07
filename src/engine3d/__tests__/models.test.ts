import { afterEach, describe, expect, it } from 'vitest';
import type { PieceType } from '../../core/types';
import { isGlbPayload, modelAvailability, probePieceModels } from '../models/modelRegistry';
import {
  PIECE_ANIMATIONS,
  PIECE_MODEL_FILES,
  PIECE_TYPES,
  describeModelSet,
  missingAnimations,
  modelPath,
  resolveClipName,
} from '../models/pieceModels';

afterEach(() => {
  modelAvailability.reset();
});

describe('engine3d · modelos externos opcionales', () => {
  it('declara un archivo por clase de pieza', () => {
    for (const type of PIECE_TYPES) {
      expect(PIECE_MODEL_FILES[type]).toMatch(/\.glb$/);
      expect(modelPath(type)).toBe(`/models/${PIECE_MODEL_FILES[type]}`);
    }
    expect(Object.keys(PIECE_MODEL_FILES)).toHaveLength(6);
  });

  it('resuelve los clips por nombre exacto, alias y subcadena', () => {
    expect(resolveClipName(['Idle', 'Walk', 'Attack', 'Hit', 'Death'], 'attack')).toBe('Attack');
    expect(resolveClipName(['Idle_A', 'Walk_Fwd', 'SwordSlash'], 'walk')).toBe('Walk_Fwd');
    expect(resolveClipName(['SwordSlash'], 'attack')).toBe('SwordSlash');
    expect(resolveClipName(['TakeDamage'], 'hit')).toBe('TakeDamage');
    expect(resolveClipName(['Dying'], 'death')).toBe('Dying');
    expect(resolveClipName(['Idle'], 'attack')).toBeNull();
  });

  it('enumera las animaciones que faltan', () => {
    expect(missingAnimations([])).toEqual([...PIECE_ANIMATIONS]);
    expect(missingAnimations(['idle', 'walk', 'attack', 'hit', 'death'])).toEqual([]);
    expect(missingAnimations(['idle', 'death'])).toEqual(['walk', 'attack', 'hit']);
  });

  it('describe el conjunto de modelos activos', () => {
    expect(describeModelSet({})).toContain('siluetas esculpidas');
    expect(describeModelSet({ p: true, q: true })).toContain('pawn.glb');
    expect(describeModelSet({ p: true })).not.toContain('king.glb');
  });

  it('marca como disponibles solo los modelos que responden', async () => {
    const requested: string[] = [];
    const availability = await probePieceModels(async (url) => {
      requested.push(url);
      return url.endsWith('pawn.glb') || url.endsWith('queen.glb');
    });
    expect(requested).toHaveLength(6);
    expect(availability).toEqual({ p: true, n: false, b: false, r: false, q: true, k: false });
    expect(modelAvailability.isAvailable('p')).toBe(true);
    expect(modelAvailability.isAvailable('k')).toBe(false);
  });

  it('trata los fallos de red como ausencia de modelo', async () => {
    const availability = await probePieceModels(async () => {
      throw new Error('sin red');
    });
    expect(Object.values(availability).every((value) => value === false)).toBe(true);
  });

  it('sondea una sola vez y notifica a los suscriptores', async () => {
    let calls = 0;
    const notifications: boolean[] = [];
    const unsubscribe = modelAvailability.subscribe(() => {
      notifications.push(modelAvailability.isAvailable('r'));
    });
    const probe = async (): Promise<boolean> => {
      calls += 1;
      return true;
    };
    await probePieceModels(probe);
    const second = await probePieceModels(probe);
    expect(calls).toBe(6);
    expect(second.r).toBe(true);
    expect(notifications.length).toBeGreaterThan(0);
    unsubscribe();
  });

  it('permite fijar disponibilidad manualmente', () => {
    modelAvailability.setAvailability('b', true);
    expect(modelAvailability.isAvailable('b')).toBe(true);
    modelAvailability.setAvailability('b', true);
    expect(modelAvailability.isAvailable('b')).toBe(true);
    modelAvailability.reset();
    expect(modelAvailability.isAvailable('b')).toBe(false);
  });

  it('exige la firma glTF para aceptar un archivo', () => {
    const valid = new Uint8Array([0x67, 0x6c, 0x54, 0x46, 0x02, 0x00, 0x00, 0x00]);
    expect(isGlbPayload(valid)).toBe(true);
    expect(isGlbPayload(new Uint8Array([0x3c, 0x21, 0x44, 0x4f]))).toBe(false);
    expect(isGlbPayload(new Uint8Array([0x67]))).toBe(false);
    expect(isGlbPayload(new Uint8Array())).toBe(false);
  });

  it('no sondea modelos durante el renderizado del servidor', async () => {
    const availability = await probePieceModels();
    expect(PIECE_TYPES.every((type: PieceType) => availability[type] === false)).toBe(true);
  });
});
