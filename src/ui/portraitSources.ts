import type { CharacterId } from '../campaign/characters';

export const PORTRAIT_SOURCES: Partial<Record<CharacterId, string[]>> = {
  alistair: ['/portraits/alistair.webp', '/portraits/alistair.jpg'],
  lyra: ['/portraits/lyra.jpg'],
  aldric: ['/portraits/aldric.jpg'],
  valeria: ['/portraits/valeria.jpg'],
  vespera: ['/portraits/vespera.webp', '/portraits/vespera.jpg'],
  seraphine: ['/portraits/seraphine.jpg'],
  malakor: ['/portraits/malakor.webp', '/portraits/malakor.jpg'],
};

export function portraitSources(id: CharacterId): string[] {
  return PORTRAIT_SOURCES[id] ?? [];
}

export function hasRealPortrait(id: CharacterId): boolean {
  return portraitSources(id).length > 0;
}
