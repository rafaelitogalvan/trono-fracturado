import { create } from 'zustand';
import {
  CINEMATIC_LABELS,
  GRAPHICS_LABELS,
  PREFERENCES_VERSION,
  UI_SCALE_MAX,
  UI_SCALE_MIN,
  defaultPreferences,
  loadPreferences,
  savePreferences,
} from '../settings/preferences';
import type { CinematicIntensity, GraphicsPreset, Preferences } from '../settings/preferences';
import { soundEngine } from '../audio/SoundEngine';

export interface SettingsStore extends Preferences {
  setMusicVolume: (value: number) => void;
  setSfxVolume: (value: number) => void;
  setNarrationVolume: (value: number) => void;
  toggleMuted: () => void;
  setUiScale: (value: number) => void;
  setGraphics: (preset: GraphicsPreset) => void;
  setCinematic: (intensity: CinematicIntensity) => void;
  resetPreferences: () => void;
}

const initial = loadPreferences();

export function applyUiScale(scale: number): void {
  if (typeof document === 'undefined') return;
  document.documentElement.style.setProperty('--ui-scale', String(scale));
}

export function syncAudio(preferences: Preferences): void {
  soundEngine.setVolume(preferences.sfxVolume);
  soundEngine.setMusicVolume(preferences.musicVolume);
  soundEngine.setMuted(preferences.muted);
}

function persist(state: Preferences): void {
  savePreferences(state);
}

function snapshot(state: SettingsStore): Preferences {
  return {
    version: PREFERENCES_VERSION,
    musicVolume: state.musicVolume,
    sfxVolume: state.sfxVolume,
    narrationVolume: state.narrationVolume,
    muted: state.muted,
    uiScale: state.uiScale,
    graphics: state.graphics,
    cinematic: state.cinematic,
    updatedAt: Date.now(),
  };
}

export const useSettingsStore = create<SettingsStore>()((set, get) => ({
  ...initial,

  setMusicVolume: (value) => {
    const musicVolume = Math.min(1, Math.max(0, value));
    soundEngine.setMusicVolume(musicVolume);
    set({ musicVolume });
    persist(snapshot(get()));
  },

  setSfxVolume: (value) => {
    const sfxVolume = Math.min(1, Math.max(0, value));
    soundEngine.setVolume(sfxVolume);
    set({ sfxVolume });
    persist(snapshot(get()));
  },

  setNarrationVolume: (value) => {
    set({ narrationVolume: Math.min(1, Math.max(0, value)) });
    persist(snapshot(get()));
  },

  toggleMuted: () => {
    const muted = !get().muted;
    soundEngine.setMuted(muted);
    set({ muted });
    persist(snapshot(get()));
  },

  setUiScale: (value) => {
    const clamped = Math.min(UI_SCALE_MAX, Math.max(UI_SCALE_MIN, Math.round(value * 100) / 100));
    applyUiScale(clamped);
    set({ uiScale: clamped });
    persist(snapshot(get()));
  },

  setGraphics: (graphics) => {
    set({ graphics });
    persist(snapshot(get()));
  },

  setCinematic: (cinematic) => {
    set({ cinematic });
    persist(snapshot(get()));
  },

  resetPreferences: () => {
    const fresh = defaultPreferences(false);
    applyUiScale(fresh.uiScale);
    syncAudio(fresh);
    set({ ...fresh });
    persist(fresh);
  },
}));

export function currentCinematic(): CinematicIntensity {
  return useSettingsStore.getState().cinematic;
}

export function graphicsLabel(preset: GraphicsPreset): string {
  return GRAPHICS_LABELS[preset];
}

export function cinematicLabel(intensity: CinematicIntensity): string {
  return CINEMATIC_LABELS[intensity];
}
