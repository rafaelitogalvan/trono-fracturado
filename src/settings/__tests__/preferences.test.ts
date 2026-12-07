import { afterEach, describe, expect, it } from 'vitest';
import {
  CINEMATIC_LABELS,
  GRAPHICS_LABELS,
  PREFERENCES_KEY,
  UI_SCALE_MAX,
  UI_SCALE_MIN,
  cinematicScale,
  defaultPreferences,
  isMobileViewport,
  loadPreferences,
  qualityFor,
  sanitizePreferences,
  savePreferences,
} from '../preferences';

interface FakeWindow {
  localStorage: Storage;
  matchMedia: (query: string) => { matches: boolean };
}

function withStorage(): { map: Map<string, string>; restore: () => void } {
  const map = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
    clear: () => map.clear(),
    key: (index: number) => [...map.keys()][index] ?? null,
    get length() {
      return map.size;
    },
  } as unknown as Storage;
  const previous = (globalThis as { window?: FakeWindow }).window;
  (globalThis as { window?: FakeWindow }).window = {
    localStorage,
    matchMedia: () => ({ matches: false }),
  };
  return {
    map,
    restore: () => {
      (globalThis as { window?: FakeWindow }).window = previous;
    },
  };
}

afterEach(() => {
  delete (globalThis as { window?: FakeWindow }).window;
});

describe('ajustes · preferencias persistentes', () => {
  it('parte de valores sensatos y baja la calidad en móvil', () => {
    const desktop = defaultPreferences(false);
    const mobile = defaultPreferences(true);
    expect(desktop.graphics).toBe('high');
    expect(mobile.graphics).toBe('low');
    expect(desktop.cinematic).toBe('full');
    expect(desktop.uiScale).toBe(1);
    expect(desktop.sfxVolume).toBeGreaterThan(0);
    expect(isMobileViewport()).toBe(false);
  });

  it('sanea archivos corruptos y acota los rangos', () => {
    const clean = sanitizePreferences({ musicVolume: 3, sfxVolume: -2, uiScale: 9, graphics: 'ultra', cinematic: 'epic' });
    expect(clean.musicVolume).toBe(1);
    expect(clean.sfxVolume).toBe(0);
    expect(clean.uiScale).toBe(UI_SCALE_MAX);
    expect(clean.graphics).toBe('high');
    expect(clean.cinematic).toBe('full');

    const tiny = sanitizePreferences({ uiScale: 0.1 });
    expect(tiny.uiScale).toBe(UI_SCALE_MIN);

    expect(sanitizePreferences(null)).toEqual(defaultPreferences(false));
    expect(sanitizePreferences('basura')).toEqual(defaultPreferences(false));
    expect(sanitizePreferences({ muted: true }).muted).toBe(true);
  });

  it('guarda y recupera los ajustes de localStorage', () => {
    const fake = withStorage();
    const custom = { ...defaultPreferences(false), musicVolume: 0.2, graphics: 'low' as const, cinematic: 'brief' as const };
    savePreferences(custom);
    expect(fake.map.has(PREFERENCES_KEY)).toBe(true);
    const loaded = loadPreferences(false);
    expect(loaded.musicVolume).toBe(0.2);
    expect(loaded.graphics).toBe('low');
    expect(loaded.cinematic).toBe('brief');
    fake.restore();
  });

  it('ignora un archivo ilegible sin romper la partida', () => {
    const fake = withStorage();
    fake.map.set(PREFERENCES_KEY, '{no-json');
    expect(loadPreferences(false).graphics).toBe('high');
    fake.restore();
  });

  it('traduce cada preset gráfico a su calidad real', () => {
    expect(qualityFor('low').shadows).toBe(false);
    expect(qualityFor('low').bloom).toBe(false);
    expect(qualityFor('low').particles).toBeLessThan(0.5);
    expect(qualityFor('medium').shadows).toBe(true);
    expect(qualityFor('high').shadowMapSize).toBe(2048);
    expect(qualityFor('high').dpr[1]).toBeGreaterThan(qualityFor('medium').dpr[1]);
    expect(GRAPHICS_LABELS.medium).toBe('Medio');
    expect(CINEMATIC_LABELS.off).toBe('Desactivada');
  });

  it('escala la cinemática según la intensidad elegida', () => {
    expect(cinematicScale('full')).toBe(1);
    expect(cinematicScale('brief')).toBeLessThan(1);
    expect(cinematicScale('off')).toBeLessThan(cinematicScale('brief'));
    expect(cinematicScale('off')).toBeGreaterThan(0);
  });
});

it('conserva los ajustes antiguos y valida el volumen de narración', () => {
  expect(sanitizePreferences({ sfxVolume: 0.2 }).narrationVolume).toBe(defaultPreferences().narrationVolume);
  expect(sanitizePreferences({ narrationVolume: -1 }).narrationVolume).toBe(0);
  expect(sanitizePreferences({ narrationVolume: 2 }).narrationVolume).toBe(1);
});
