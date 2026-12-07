export type GraphicsPreset = 'low' | 'medium' | 'high';
export type CinematicIntensity = 'full' | 'brief' | 'off';
export type MusicTrack = 'banquet' | 'siege' | 'trono' | 'off';

export interface Preferences {
  version: number;
  musicVolume: number;
  sfxVolume: number;
  narrationVolume: number;
  muted: boolean;
  uiScale: number;
  graphics: GraphicsPreset;
  cinematic: CinematicIntensity;
  updatedAt: number;
}

export interface GraphicsQuality {
  shadows: boolean;
  shadowMapSize: number;
  bloom: boolean;
  bloomIntensity: number;
  particles: number;
  vignette: boolean;
  dpr: [number, number];
}

export const PREFERENCES_KEY = 'trono-fracturado.preferences.v1';
export const PREFERENCES_VERSION = 1;

export const UI_SCALE_MIN = 0.85;
export const UI_SCALE_MAX = 1.25;

export const GRAPHICS_QUALITY: Record<GraphicsPreset, GraphicsQuality> = {
  low: {
    shadows: false,
    shadowMapSize: 512,
    bloom: false,
    bloomIntensity: 0,
    particles: 0.35,
    vignette: false,
    dpr: [1, 1],
  },
  medium: {
    shadows: true,
    shadowMapSize: 1024,
    bloom: true,
    bloomIntensity: 0.22,
    particles: 0.7,
    vignette: true,
    dpr: [1, 1.6],
  },
  high: {
    shadows: true,
    shadowMapSize: 2048,
    bloom: true,
    bloomIntensity: 0.3,
    particles: 1,
    vignette: true,
    dpr: [1, 2],
  },
};

export const GRAPHICS_LABELS: Record<GraphicsPreset, string> = {
  low: 'Bajo',
  medium: 'Medio',
  high: 'Alto',
};

export const CINEMATIC_LABELS: Record<CinematicIntensity, string> = {
  full: 'Completa',
  brief: 'Breve',
  off: 'Desactivada',
};

export function defaultPreferences(mobile = false): Preferences {
  return {
    version: PREFERENCES_VERSION,
    musicVolume: 0.4,
    sfxVolume: 0.7,
    narrationVolume: 0.8,
    muted: false,
    uiScale: 1,
    graphics: mobile ? 'low' : 'high',
    cinematic: 'full',
    updatedAt: 0,
  };
}

export function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia !== 'function') return false;
  try {
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const narrow = window.matchMedia('(max-width: 960px)').matches;
    const short = window.matchMedia('(max-height: 540px)').matches;
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const android = /Android/i.test(ua);
    return coarse || narrow || short || android;
  } catch {
    return false;
  }
}

function clampVolume(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}

function clampScale(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(UI_SCALE_MAX, Math.max(UI_SCALE_MIN, Math.round(value * 100) / 100));
}

export function sanitizePreferences(raw: unknown, mobile = false): Preferences {
  const base = defaultPreferences(mobile);
  if (typeof raw !== 'object' || raw === null) return base;
  const candidate = raw as Partial<Preferences>;
  const graphics =
    candidate.graphics === 'low' || candidate.graphics === 'medium' || candidate.graphics === 'high'
      ? candidate.graphics
      : base.graphics;
  const cinematic =
    candidate.cinematic === 'full' || candidate.cinematic === 'brief' || candidate.cinematic === 'off'
      ? candidate.cinematic
      : base.cinematic;
  return {
    version: PREFERENCES_VERSION,
    musicVolume: clampVolume(candidate.musicVolume, base.musicVolume),
    sfxVolume: clampVolume(candidate.sfxVolume, base.sfxVolume),
    narrationVolume: clampVolume(candidate.narrationVolume, base.narrationVolume),
    muted: candidate.muted === true,
    uiScale: clampScale(candidate.uiScale, base.uiScale),
    graphics,
    cinematic,
    updatedAt: typeof candidate.updatedAt === 'number' && Number.isFinite(candidate.updatedAt) ? candidate.updatedAt : 0,
  };
}

function storage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probe = '__tf_prefs_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadPreferences(mobile = isMobileViewport()): Preferences {
  const store = storage();
  if (!store) return defaultPreferences(mobile);
  try {
    const raw = store.getItem(PREFERENCES_KEY);
    if (!raw) return defaultPreferences(mobile);
    return sanitizePreferences(JSON.parse(raw), mobile);
  } catch {
    return defaultPreferences(mobile);
  }
}

export function savePreferences(preferences: Preferences): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(PREFERENCES_KEY, JSON.stringify({ ...preferences, updatedAt: Date.now() }));
  } catch {
    return;
  }
}

export function qualityFor(preset: GraphicsPreset): GraphicsQuality {
  return GRAPHICS_QUALITY[preset];
}

export function cinematicScale(intensity: CinematicIntensity): number {
  if (intensity === 'brief') return 0.45;
  if (intensity === 'off') return 0.12;
  return 1;
}

export const MOBILE_DPR_CAP = 1.2;

export const MOBILE_SHADOW_SIZE = 512;

export function mobileQuality(base: GraphicsQuality, preset: GraphicsPreset = 'high'): GraphicsQuality {
  const cap: [number, number] = [1, preset === 'high' ? Math.min(base.dpr[1], MOBILE_DPR_CAP) : 1];
  return {
    ...base,
    dpr: cap,
    bloom: false,
    bloomIntensity: 0,
    shadows: preset === 'high',
    shadowMapSize: Math.min(base.shadowMapSize, MOBILE_SHADOW_SIZE),
  };
}

export function deviceQuality(preset: GraphicsPreset, mobile: boolean): GraphicsQuality {
  const base = GRAPHICS_QUALITY[preset];
  return mobile ? mobileQuality(base, preset) : base;
}
