export function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

export function easeOutCubic(t: number): number {
  const clamped = clamp01(t);
  return 1 - (1 - clamped) ** 3;
}

export function easeInCubic(t: number): number {
  const clamped = clamp01(t);
  return clamped ** 3;
}

export function easeInOutCubic(t: number): number {
  const clamped = clamp01(t);
  return clamped < 0.5 ? 4 * clamped ** 3 : 1 - (-2 * clamped + 2) ** 3 / 2;
}

export function smoothstep(t: number): number {
  const clamped = clamp01(t);
  return clamped * clamped * (3 - 2 * clamped);
}

export function segment(t: number, from: number, to: number): number {
  if (to <= from) return t >= to ? 1 : 0;
  return clamp01((t - from) / (to - from));
}

export function dampedOscillation(t: number, frequency: number, decay: number, phase = 0): number {
  return Math.sin(t * frequency + phase) * Math.exp(-t * decay);
}
