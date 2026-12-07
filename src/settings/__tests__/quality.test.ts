import { describe, expect, it } from 'vitest';
import { MOBILE_SHADOW_SIZE, deviceQuality } from '../preferences';

describe('settings · presupuesto de GPU en móvil', () => {
  it('apaga sombras dinámicas y fija dpr 1 en Bajo y Medio', () => {
    for (const preset of ['low', 'medium'] as const) {
      const quality = deviceQuality(preset, true);
      expect(quality.shadows).toBe(false);
      expect(quality.dpr).toEqual([1, 1]);
      expect(quality.bloom).toBe(false);
      expect(quality.shadowMapSize).toBeLessThanOrEqual(MOBILE_SHADOW_SIZE);
    }
  });

  it('permite algo de resolución en Alto sin pasar de 1.2 ni de sombras 512', () => {
    const quality = deviceQuality('high', true);
    expect(quality.dpr).toEqual([1, 1.2]);
    expect(quality.shadows).toBe(true);
    expect(quality.shadowMapSize).toBeLessThanOrEqual(MOBILE_SHADOW_SIZE);
    expect(quality.bloom).toBe(false);
  });

  it('no toca los presets de escritorio', () => {
    const quality = deviceQuality('high', false);
    expect(quality.shadows).toBe(true);
    expect(quality.bloom).toBe(true);
    expect(quality.dpr).toEqual([1, 2]);
    expect(quality.shadowMapSize).toBe(2048);
  });
});
