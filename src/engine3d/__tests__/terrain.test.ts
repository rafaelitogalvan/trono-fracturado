import { describe, expect, it } from 'vitest';
import {
  TERRAIN_FLAT_RADIUS,
  TERRAIN_MAX_HEIGHT,
  TERRAIN_OUTER_RADIUS,
  bobbingTransform,
  fbm,
  particleCount,
  scatterField,
  terrainHeight,
  valueNoise,
  windOffset,
} from '../terrainProfile';

describe('engine3d · perfil del terreno de arena', () => {
  it('mantiene completamente plana la zona central del tablero', () => {
    const samples: [number, number][] = [
      [0, 0], [4.2, 0], [0, -4.2], [3, 3], [-3.1, 2.7], [TERRAIN_FLAT_RADIUS - 0.01, 0],
    ];
    for (const [x, z] of samples) {
      expect(terrainHeight(x, z)).toBe(0);
    }
  });

  it('levanta colinas fuera del area de juego sin superar el techo', () => {
    let raised = 0;
    for (let angle = 0; angle < Math.PI * 2; angle += 0.2) {
      const radius = TERRAIN_FLAT_RADIUS + 2.4;
      const height = terrainHeight(Math.cos(angle) * radius, Math.sin(angle) * radius);
      expect(height).toBeGreaterThanOrEqual(0);
      expect(height).toBeLessThanOrEqual(TERRAIN_MAX_HEIGHT + 0.3);
      if (height > 0.05) raised += 1;
    }
    expect(raised).toBeGreaterThan(20);
  });

  it('se desvanece en el borde exterior del terreno', () => {
    const beyond = terrainHeight(TERRAIN_OUTER_RADIUS * 1.15, 0);
    expect(beyond).toBe(0);
  });

  it('es determinista y no depende del orden de consulta', () => {
    const first = terrainHeight(7.3, -4.1);
    const noise = valueNoise(1.234, 5.678);
    expect(terrainHeight(7.3, -4.1)).toBe(first);
    expect(valueNoise(1.234, 5.678)).toBe(noise);
    expect(fbm(2.5, 3.5)).toBe(fbm(2.5, 3.5));
    expect(fbm(2.5, 3.5)).toBeGreaterThanOrEqual(0);
    expect(fbm(2.5, 3.5)).toBeLessThanOrEqual(1);
  });

  it('reparte la vegetacion fuera del tablero y sobre el relieve real', () => {
    const field = scatterField(120, 77);
    expect(field).toHaveLength(120);
    for (const point of field) {
      const radius = Math.hypot(point.x, point.z);
      expect(radius).toBeGreaterThan(TERRAIN_FLAT_RADIUS);
      expect(radius).toBeLessThanOrEqual(TERRAIN_OUTER_RADIUS);
      expect(point.y).toBe(terrainHeight(point.x, point.z));
      expect(point.scale).toBeGreaterThan(0);
    }
    expect(scatterField(0, 1)).toEqual([]);
  });

  it('acota el vaiven del viento y el balanceo de las naves', () => {
    for (let time = 0; time < 12; time += 0.37) {
      expect(Math.abs(windOffset(time, 1.1))).toBeLessThan(0.2);
      const motion = bobbingTransform(time, 0.6);
      expect(Math.abs(motion.y)).toBeLessThan(0.1);
      expect(Math.abs(motion.roll)).toBeLessThan(0.05);
      expect(Math.abs(motion.pitch)).toBeLessThan(0.05);
    }
    expect(windOffset(1.5, 0.2)).not.toBe(windOffset(1.5, 2.2));
  });

  it('escala la densidad de particulas segun el preset grafico', () => {
    expect(particleCount(0, 200)).toBe(0);
    expect(particleCount(0.35, 200)).toBe(70);
    expect(particleCount(1, 200)).toBe(200);
    expect(particleCount(2, 200)).toBe(200);
  });
});
