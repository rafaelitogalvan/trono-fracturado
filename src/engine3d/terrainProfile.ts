export const TERRAIN_FLAT_RADIUS = 5.4;

export const TERRAIN_OUTER_RADIUS = 16;

export const TERRAIN_MAX_HEIGHT = 2.35;

export const TERRAIN_SEGMENTS = 48;

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x: number, z: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothStep(edge0: number, edge1: number, value: number): number {
  if (edge1 === edge0) return value < edge0 ? 0 : 1;
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function valueNoise(x: number, z: number, seed = 1337): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  const n00 = hash2(xi, zi, seed);
  const n10 = hash2(xi + 1, zi, seed);
  const n01 = hash2(xi, zi + 1, seed);
  const n11 = hash2(xi + 1, zi + 1, seed);
  const top = n00 + (n10 - n00) * u;
  const bottom = n01 + (n11 - n01) * u;
  return top + (bottom - top) * v;
}

export function fbm(x: number, z: number, seed = 1337, octaves = 4): number {
  let amplitude = 0.5;
  let frequency = 1;
  let total = 0;
  let norm = 0;
  for (let octave = 0; octave < octaves; octave += 1) {
    total += valueNoise(x * frequency, z * frequency, seed + octave * 101) * amplitude;
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.07;
  }
  return norm > 0 ? total / norm : 0;
}

export function terrainHeight(x: number, z: number, seed = 1337): number {
  const radius = Math.hypot(x, z);
  if (radius <= TERRAIN_FLAT_RADIUS) return 0;
  const rise = smoothStep(TERRAIN_FLAT_RADIUS, TERRAIN_OUTER_RADIUS, radius);
  const ridge = fbm(x * 0.17, z * 0.17, seed, 4);
  const swell = fbm(x * 0.42, z * 0.42, seed + 47, 3);
  const shape = 0.35 + 0.65 * ridge;
  const relief = TERRAIN_MAX_HEIGHT * rise * shape + 0.42 * rise * (swell - 0.5);
  const edgeFade = 1 - smoothStep(TERRAIN_OUTER_RADIUS * 0.86, TERRAIN_OUTER_RADIUS * 1.04, radius);
  return Math.max(0, relief * Math.max(0, edgeFade));
}

export function terrainSink(x: number, z: number): number {
  const radius = Math.hypot(x, z);
  return radius <= TERRAIN_FLAT_RADIUS ? 0 : -0.06 * smoothStep(TERRAIN_FLAT_RADIUS, TERRAIN_FLAT_RADIUS + 2, radius);
}

export interface ScatterPoint {
  x: number;
  z: number;
  y: number;
  scale: number;
  phase: number;
}

export function scatterField(
  count: number,
  seed: number,
  innerRadius = TERRAIN_FLAT_RADIUS + 0.35,
  outerRadius = TERRAIN_OUTER_RADIUS * 0.92,
): ScatterPoint[] {
  if (count <= 0) return [];
  const random = mulberry32(seed);
  const clusters = Math.max(6, Math.round(Math.sqrt(count) * 0.9));
  const centers: { x: number; z: number; spread: number }[] = [];
  for (let index = 0; index < clusters; index += 1) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(
      innerRadius * innerRadius + random() * (outerRadius * outerRadius - innerRadius * innerRadius),
    );
    centers.push({ x: Math.cos(angle) * radius, z: Math.sin(angle) * radius, spread: 0.5 + random() * 1.05 });
  }
  const points: ScatterPoint[] = [];
  for (let index = 0; index < count; index += 1) {
    const center = centers[Math.floor(random() * clusters) % clusters];
    const angle = random() * Math.PI * 2;
    const spread = Math.sqrt(random()) * center.spread * (0.55 + random() * 0.9);
    let x = center.x + Math.cos(angle) * spread;
    let z = center.z + Math.sin(angle) * spread;
    const radius = Math.hypot(x, z);
    if (radius < innerRadius) {
      const push = (innerRadius + 0.08) / Math.max(radius, 1e-4);
      x *= push;
      z *= push;
    } else if (radius > outerRadius) {
      const pull = outerRadius / radius;
      x *= pull;
      z *= pull;
    }
    points.push({
      x,
      z,
      y: terrainHeight(x, z),
      scale: 0.58 + random() * 0.95,
      phase: random() * Math.PI * 2,
    });
  }
  return points;
}

export function windOffset(time: number, phase: number, amplitude = 0.11, speed = 1.4): number {
  return Math.sin(time * speed + phase) * amplitude + Math.sin(time * speed * 2.31 + phase * 1.7) * amplitude * 0.34;
}

export interface BobTransform {
  y: number;
  roll: number;
  pitch: number;
}

export function bobbingTransform(time: number, phase: number, amplitude = 0.055): BobTransform {
  return {
    y: Math.sin(time * 1.05 + phase) * amplitude + Math.sin(time * 0.47 + phase * 2.1) * amplitude * 0.4,
    roll: Math.sin(time * 0.83 + phase) * 0.035,
    pitch: Math.cos(time * 0.71 + phase * 1.3) * 0.028,
  };
}

export function particleCount(preset: number, base: number): number {
  if (preset <= 0) return 0;
  return Math.max(0, Math.round(base * Math.min(1, preset)));
}

export function grassTuftCount(preset: 'low' | 'medium' | 'high'): number {
  if (preset === 'low') return 150;
  if (preset === 'medium') return 300;
  return 450;
}
