import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  DUEL_CAMERA_HEIGHT,
  DUEL_DISTANCE_FACTOR,
  DUEL_FOV,
  DUEL_MIN_DISTANCE,
  DUEL_TARGET_HEIGHT,
  bothInFrame,
  duelFraming,
} from '../duelCamera';

function at(x: number, z: number, y = 0): THREE.Vector3 {
  return new THREE.Vector3(x, y, z);
}

describe('cámara · encuadre del duelo', () => {
  it('apunta al punto medio entre los combatientes', () => {
    const attacker = at(-1, 0);
    const defender = at(1, 0);
    const framing = duelFraming(attacker, defender);
    expect(framing.target.x).toBeCloseTo(0);
    expect(framing.target.z).toBeCloseTo(0);
    expect(framing.target.y).toBeCloseTo(DUEL_TARGET_HEIGHT);
  });

  it('aplica el mínimo de distancia en duelos cortos', () => {
    const framing = duelFraming(at(-0.3, 0), at(0.3, 0));
    expect(framing.separation).toBeCloseTo(0.6);
    expect(framing.distance).toBe(DUEL_MIN_DISTANCE);
  });

  it('aleja la cámara proporcionalmente en duelos largos', () => {
    const attacker = at(-3, 0);
    const defender = at(3, 0);
    const framing = duelFraming(attacker, defender);
    expect(framing.separation).toBeCloseTo(6);
    expect(framing.distance).toBeCloseTo(6 * DUEL_DISTANCE_FACTOR);
    expect(framing.distance).toBeGreaterThan(DUEL_MIN_DISTANCE);
  });

  it('coloca la cámara en perpendicular al eje del duelo', () => {
    const attacker = at(-2, -2);
    const defender = at(2, 2);
    const framing = duelFraming(attacker, defender);
    const axis = new THREE.Vector3().subVectors(defender, attacker).normalize();
    const offset = new THREE.Vector3().subVectors(framing.position, framing.target);
    offset.y = 0;
    expect(offset.dot(axis)).toBeCloseTo(0, 6);
    expect(framing.position.y).toBeCloseTo(DUEL_CAMERA_HEIGHT);
    expect(framing.fov).toBe(DUEL_FOV);
    expect(framing.damping).toBeGreaterThan(0);
  });

  it('encuadra a ambos combatientes en capturas cortas, largas y diagonales', () => {
    const cases: Array<[THREE.Vector3, THREE.Vector3]> = [
      [at(-0.5, 0), at(0.5, 0)],
      [at(-1, 0), at(1, 0)],
      [at(-4, 0), at(4, 0)],
      [at(-3, -3), at(3, 3)],
      [at(0, 0), at(7, 1)],
      [at(-3.5, 2.5), at(3.5, -2.5)],
    ];
    for (const [attacker, defender] of cases) {
      const framing = duelFraming(attacker, defender);
      expect(bothInFrame(framing, attacker, defender, 1.6)).toBe(true);
      expect(bothInFrame(framing, attacker, defender, 1)).toBe(true);
    }
  });

  it('mantiene el duelo corto en cuadro incluso en un lienzo estrecho', () => {
    const attacker = at(-0.5, 0);
    const defender = at(0.5, 0);
    const framing = duelFraming(attacker, defender);
    expect(bothInFrame(framing, attacker, defender, 0.75)).toBe(true);
    expect(bothInFrame(framing, attacker, defender, 0.5)).toBe(true);
  });

  it('mide la altura respecto al eje óptico, no al objetivo', () => {
    const framing = duelFraming(at(-1, 0), at(1, 0));
    expect(bothInFrame(framing, at(-1, 0, 0), at(1, 0, 0), 1.4)).toBe(true);
    expect(bothInFrame(framing, at(-1, 0, 40), at(1, 0, 40), 1.4)).toBe(false);
  });

  it('detecta combatientes fuera de cuadro', () => {
    const framing = duelFraming(at(-0.5, 0), at(0.5, 0));
    expect(bothInFrame(framing, at(-9, 0), at(9, 0), 1.4)).toBe(false);
    const degenerate = { ...framing, position: framing.target.clone() };
    expect(bothInFrame(degenerate, at(-1, 0), at(1, 0), 1.4)).toBe(false);
  });

  it('resuelve un duelo degenerado sin NaN', () => {
    const same = at(1, 1);
    const framing = duelFraming(same, same.clone());
    expect(Number.isFinite(framing.position.x)).toBe(true);
    expect(Number.isFinite(framing.position.z)).toBe(true);
    expect(framing.separation).toBe(0);
    expect(framing.distance).toBe(DUEL_MIN_DISTANCE);
  });

  it('usa un vector vertical alternativo sin perder el perpendicular', () => {
    const attacker = at(-1, 0);
    const defender = at(1, 0);
    const framing = duelFraming(attacker, defender, new THREE.Vector3(0, 1, 0));
    const axis = new THREE.Vector3().subVectors(defender, attacker).normalize();
    const offset = new THREE.Vector3().subVectors(framing.position, framing.target);
    offset.y = 0;
    expect(offset.dot(axis)).toBeCloseTo(0, 6);
  });
});
