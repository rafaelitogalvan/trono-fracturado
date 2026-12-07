import type { PieceType } from '../../core/types';

export const MODEL_BASE_PATH = '/models/';

export const PIECE_MODEL_FILES: Record<PieceType, string> = {
  p: 'pawn.glb',
  r: 'rook.glb',
  n: 'knight.glb',
  b: 'bishop.glb',
  q: 'queen.glb',
  k: 'king.glb',
};

export const PIECE_TYPES: PieceType[] = ['p', 'r', 'n', 'b', 'q', 'k'];

export const PIECE_ANIMATIONS = ['idle', 'walk', 'attack', 'hit', 'death'] as const;

export type PieceAnimation = (typeof PIECE_ANIMATIONS)[number];

export const PIECE_ANIMATION_ALIASES: Record<PieceAnimation, string[]> = {
  idle: ['idle', 'idle_a', 'stand', 'breath', 'rest'],
  walk: ['walk', 'walking', 'move', 'run', 'march'],
  attack: ['attack', 'strike', 'slash', 'swing', 'cast', 'stab'],
  hit: ['hit', 'hurt', 'damage', 'impact', 'block', 'recoil'],
  death: ['death', 'die', 'dying', 'fall', 'defeat'],
};

export function modelPath(type: PieceType): string {
  return `${MODEL_BASE_PATH}${PIECE_MODEL_FILES[type]}`;
}

export function resolveClipName(clips: readonly string[], wanted: PieceAnimation): string | null {
  const normalized = clips.map((clip) => ({ clip, key: clip.toLowerCase().trim() }));
  for (const alias of PIECE_ANIMATION_ALIASES[wanted]) {
    const exact = normalized.find((item) => item.key === alias);
    if (exact) return exact.clip;
  }
  for (const alias of PIECE_ANIMATION_ALIASES[wanted]) {
    const partial = normalized.find((item) => item.key.includes(alias));
    if (partial) return partial.clip;
  }
  return null;
}

export function missingAnimations(clips: readonly string[]): PieceAnimation[] {
  return PIECE_ANIMATIONS.filter((animation) => resolveClipName(clips, animation) === null);
}

export function describeModelSet(available: Partial<Record<PieceType, boolean>>): string {
  const present = PIECE_TYPES.filter((type) => available[type] === true);
  if (present.length === 0) return 'Sin modelos externos: siluetas esculpidas por código.';
  return `Modelos externos activos: ${present.map((type) => PIECE_MODEL_FILES[type]).join(', ')}`;
}
