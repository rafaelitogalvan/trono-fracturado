import * as THREE from 'three';

const TEXTURE_SIZE = 512;

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface ProceduralCanvas {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
}

function createProceduralCanvas(size = TEXTURE_SIZE): ProceduralCanvas | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return null;
  return { canvas, context };
}

function fallbackTexture(color: number): THREE.DataTexture {
  const data = new Uint8Array([color, color, color, 255]);
  const texture = new THREE.DataTexture(data, 1, 1);
  texture.needsUpdate = true;
  return texture;
}

function finish(canvas: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function grain(
  context: CanvasRenderingContext2D,
  size: number,
  strength: number,
  seed: number,
): void {
  const random = seededRandom(seed);
  const image = context.getImageData(0, 0, size, size);
  const data = image.data;
  for (let index = 0; index < data.length; index += 4) {
    const delta = (random() - 0.5) * strength;
    data[index] = Math.max(0, Math.min(255, data[index] + delta));
    data[index + 1] = Math.max(0, Math.min(255, data[index + 1] + delta));
    data[index + 2] = Math.max(0, Math.min(255, data[index + 2] + delta));
  }
  context.putImageData(image, 0, 0);
}

function drawVeins(
  context: CanvasRenderingContext2D,
  size: number,
  seed: number,
  color: string,
  count: number,
): void {
  const random = seededRandom(seed);
  context.save();
  context.lineCap = 'round';
  for (let vein = 0; vein < count; vein += 1) {
    const startX = random() * size;
    const startY = random() * size;
    context.beginPath();
    context.moveTo(startX, startY);
    let x = startX;
    let y = startY;
    const segments = 3 + Math.floor(random() * 4);
    for (let segment = 0; segment < segments; segment += 1) {
      const controlX = x + (random() - 0.5) * size * 0.5;
      const controlY = y + (random() - 0.5) * size * 0.5;
      const endX = x + (random() - 0.5) * size * 0.42;
      const endY = y + (random() - 0.5) * size * 0.42;
      context.quadraticCurveTo(controlX, controlY, endX, endY);
      x = endX;
      y = endY;
    }
    context.strokeStyle = color;
    context.globalAlpha = 0.06 + random() * 0.16;
    context.lineWidth = 0.6 + random() * 2.4;
    context.stroke();
  }
  context.restore();
}


export interface TileTextures {
  albedo: THREE.Texture;
  bump: THREE.Texture;
  roughness: THREE.Texture;
  emissive: THREE.Texture;
}

function emptyTileTextures(): TileTextures {
  return {
    albedo: fallbackTexture(128),
    bump: fallbackTexture(128),
    roughness: fallbackTexture(200),
    emissive: fallbackTexture(0),
  };
}

function banding(
  context: CanvasRenderingContext2D,
  size: number,
  bands: number,
  color: string,
  seed: number,
): void {
  const random = seededRandom(seed);
  context.save();
  context.strokeStyle = color;
  for (let band = 0; band < bands; band += 1) {
    const y = (band / bands) * size + random() * 4;
    context.globalAlpha = 0.35 + random() * 0.5;
    context.lineWidth = 0.8 + random() * 3.4;
    context.beginPath();
    context.moveTo(0, y);
    for (let x = 0; x <= size; x += size / 8) {
      context.lineTo(x, y + Math.sin((x / size) * Math.PI * 2 + band) * (1.5 + random() * 3));
    }
    context.stroke();
  }
  context.restore();
}

function mottle(
  context: CanvasRenderingContext2D,
  size: number,
  color: string,
  strength: number,
  blobs: number,
  seed: number,
): void {
  const random = seededRandom(seed);
  context.save();
  context.fillStyle = color;
  for (let blob = 0; blob < blobs; blob += 1) {
    const radius = size * (0.06 + random() * 0.22);
    const x = random() * size;
    const y = random() * size;
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `rgba(0, 0, 0, ${strength * (0.6 + random() * 0.4)})`);
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    context.globalCompositeOperation = 'source-over';
    context.fillStyle = gradient;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  context.restore();
}

function pores(
  context: CanvasRenderingContext2D,
  size: number,
  color: string,
  count: number,
  seed: number,
): void {
  const random = seededRandom(seed);
  context.save();
  context.fillStyle = color;
  for (let pore = 0; pore < count; pore += 1) {
    const radius = 0.6 + random() * 2.4;
    context.globalAlpha = 0.25 + random() * 0.45;
    context.beginPath();
    context.arc(random() * size, random() * size, radius, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

function cracks(
  context: CanvasRenderingContext2D,
  size: number,
  color: string,
  count: number,
  seed: number,
): void {
  const random = seededRandom(seed);
  context.save();
  context.strokeStyle = color;
  context.lineCap = 'round';
  for (let crack = 0; crack < count; crack += 1) {
    let x = random() * size;
    let y = random() * size;
    context.beginPath();
    context.moveTo(x, y);
    context.globalAlpha = 0.4 + random() * 0.4;
    context.lineWidth = 0.7 + random() * 1.6;
    const steps = 2 + Math.floor(random() * 4);
    for (let step = 0; step < steps; step += 1) {
      const nextX = x + (random() - 0.5) * size * 0.3;
      const nextY = y + (random() - 0.5) * size * 0.3;
      context.lineTo(nextX, nextY);
      if (random() > 0.55) {
        context.moveTo(nextX, nextY);
      }
      x = nextX;
      y = nextY;
    }
    context.stroke();
  }
  context.restore();
}

function bronzeInlays(
  context: CanvasRenderingContext2D,
  size: number,
  count: number,
  seed: number,
  options: { fill: string; edge: string; raised: boolean },
): void {
  const random = seededRandom(seed);
  context.save();
  for (let inlay = 0; inlay < count; inlay += 1) {
    const width = size * (0.06 + random() * 0.16);
    const height = size * (0.012 + random() * 0.02);
    const x = size * (0.12 + random() * 0.7);
    const y = size * (0.12 + random() * 0.7);
    const angle = (random() - 0.5) * 0.5;
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.globalAlpha = 0.55 + random() * 0.35;
    context.fillStyle = options.fill;
    if (options.raised) {
      context.shadowColor = 'rgba(255, 226, 170, 0.5)';
      context.shadowBlur = 3;
    }
    context.fillRect(-width / 2, -height / 2, width, height);
    context.restore();
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.globalAlpha = 0.35 + random() * 0.3;
    context.strokeStyle = options.edge;
    context.lineWidth = 1.4;
    context.strokeRect(-width / 2, -height / 2, width, height);
    context.restore();
  }
  context.restore();
}

function chiselBorder(
  context: CanvasRenderingContext2D,
  size: number,
  shadow: string,
  highlight: string,
): void {
  const inset = size * 0.035;
  context.save();
  context.lineWidth = size * 0.012;
  context.strokeStyle = shadow;
  context.strokeRect(inset, inset, size - inset * 2, size - inset * 2);
  context.lineWidth = size * 0.006;
  context.strokeStyle = highlight;
  context.strokeRect(inset * 1.6, inset * 1.6, size - inset * 3.2, size - inset * 3.2);
  const bevel = size * 0.05;
  context.globalAlpha = 0.5;
  context.fillStyle = highlight;
  context.fillRect(inset, inset, size - inset * 2, bevel * 0.35);
  context.fillStyle = shadow;
  context.fillRect(inset, size - inset - bevel * 0.35, size - inset * 2, bevel * 0.35);
  context.restore();
}

export function createMarbleTextures(): TileTextures {
  const albedoCanvas = createProceduralCanvas();
  const bumpCanvas = createProceduralCanvas();
  const roughCanvas = createProceduralCanvas();
  if (!albedoCanvas || !bumpCanvas || !roughCanvas) return emptyTileTextures();
  const size = TEXTURE_SIZE;

  const albedo = albedoCanvas.context;
  const base = albedo.createLinearGradient(0, 0, size * 0.35, size);
  base.addColorStop(0, '#f7eeda');
  base.addColorStop(0.45, '#e9dcc0');
  base.addColorStop(1, '#d7c5a5');
  albedo.fillStyle = base;
  albedo.fillRect(0, 0, size, size);
  banding(albedo, size, 44, 'rgba(146, 122, 88, 0.09)', 21);
  mottle(albedo, size, '#c9b492', 0.16, 14, 31);
  drawVeins(albedo, size, 7, '#bd9d63', 20);
  drawVeins(albedo, size, 23, '#8b7450', 14);
  pores(albedo, size, '#7d6747', 260, 12);
  grain(albedo, size, 11, 91);
  chiselBorder(albedo, size, 'rgba(118, 98, 68, 0.42)', 'rgba(255, 249, 233, 0.45)');

  const bump = bumpCanvas.context;
  bump.fillStyle = '#808080';
  bump.fillRect(0, 0, size, size);
  banding(bump, size, 44, 'rgba(40, 40, 40, 0.5)', 21);
  drawVeins(bump, size, 7, '#c6c6c6', 20);
  drawVeins(bump, size, 23, '#5e5e5e', 14);
  pores(bump, size, '#2c2c2c', 260, 12);
  grain(bump, size, 44, 91);
  chiselBorder(bump, size, '#333333', '#dcdcdc');

  const rough = roughCanvas.context;
  rough.fillStyle = '#b2b2b2';
  rough.fillRect(0, 0, size, size);
  banding(rough, size, 40, 'rgba(255, 255, 255, 0.35)', 21);
  drawVeins(rough, size, 7, '#9a9a9a', 20);
  pores(rough, size, '#e8e8e8', 240, 12);
  grain(rough, size, 26, 12);
  chiselBorder(rough, size, '#8c8c8c', '#d0d0d0');

  return {
    albedo: finish(albedoCanvas.canvas, true),
    bump: finish(bumpCanvas.canvas, false),
    roughness: finish(roughCanvas.canvas, false),
    emissive: fallbackTexture(0),
  };
}

export function createSlateTextures(): TileTextures {
  const albedoCanvas = createProceduralCanvas();
  const bumpCanvas = createProceduralCanvas();
  const roughCanvas = createProceduralCanvas();
  const emissiveCanvas = createProceduralCanvas();
  if (!albedoCanvas || !bumpCanvas || !roughCanvas || !emissiveCanvas) return emptyTileTextures();
  const size = TEXTURE_SIZE;

  const albedo = albedoCanvas.context;
  const base = albedo.createLinearGradient(0, 0, size * 0.4, size);
  base.addColorStop(0, '#302b26');
  base.addColorStop(0.5, '#221e1a');
  base.addColorStop(1, '#15120f');
  albedo.fillStyle = base;
  albedo.fillRect(0, 0, size, size);
  banding(albedo, size, 34, 'rgba(96, 84, 68, 0.12)', 41);
  mottle(albedo, size, '#4a433a', 0.14, 12, 77);
  cracks(albedo, size, 'rgba(8, 7, 6, 0.75)', 18, 63);
  pores(albedo, size, '#0d0b09', 220, 19);
  bronzeInlays(albedo, size, 3, 17, { fill: 'rgba(166, 116, 56, 0.55)', edge: 'rgba(206, 162, 96, 0.5)', raised: false });
  grain(albedo, size, 9, 63);
  chiselBorder(albedo, size, 'rgba(10, 9, 8, 0.55)', 'rgba(150, 128, 96, 0.28)');

  const bump = bumpCanvas.context;
  bump.fillStyle = '#7a7a7a';
  bump.fillRect(0, 0, size, size);
  banding(bump, size, 34, 'rgba(30, 30, 30, 0.5)', 41);
  cracks(bump, size, '#1e1e1e', 18, 63);
  pores(bump, size, '#262626', 220, 19);
  bronzeInlays(bump, size, 3, 17, { fill: '#dcdcdc', edge: '#f2f2f2', raised: true });
  grain(bump, size, 22, 63);
  chiselBorder(bump, size, '#2a2a2a', '#d4d4d4');

  const rough = roughCanvas.context;
  rough.fillStyle = '#a4a4a4';
  rough.fillRect(0, 0, size, size);
  banding(rough, size, 30, 'rgba(255, 255, 255, 0.3)', 41);
  cracks(rough, size, '#e4e4e4', 18, 63);
  bronzeInlays(rough, size, 3, 17, { fill: '#4e4e4e', edge: '#5e5e5e', raised: false });
  grain(rough, size, 18, 5);
  chiselBorder(rough, size, '#c8c8c8', '#8a8a8a');

  const emissive = emissiveCanvas.context;
  emissive.fillStyle = '#000000';
  emissive.fillRect(0, 0, size, size);
  bronzeInlays(emissive, size, 3, 17, { fill: 'rgba(72, 46, 20, 1)', edge: 'rgba(96, 66, 30, 0.8)', raised: false });

  return {
    albedo: finish(albedoCanvas.canvas, true),
    bump: finish(bumpCanvas.canvas, false),
    roughness: finish(roughCanvas.canvas, false),
    emissive: finish(emissiveCanvas.canvas, true),
  };
}

export function createWoodTextures(): TileTextures {
  const albedoCanvas = createProceduralCanvas();
  const bumpCanvas = createProceduralCanvas();
  const roughCanvas = createProceduralCanvas();
  if (!albedoCanvas || !bumpCanvas || !roughCanvas) return emptyTileTextures();
  const size = TEXTURE_SIZE;

  const albedo = albedoCanvas.context;
  const base = albedo.createLinearGradient(0, 0, size, 0);
  base.addColorStop(0, '#3c2a1b');
  base.addColorStop(0.5, '#4a3320');
  base.addColorStop(1, '#33241a');
  albedo.fillStyle = base;
  albedo.fillRect(0, 0, size, size);

  const random = seededRandom(131);
  albedo.save();
  for (let plank = 0; plank < 4; plank += 1) {
    const y = (plank / 4) * size;
    albedo.globalAlpha = 0.5;
    albedo.fillStyle = plank % 2 === 0 ? 'rgba(24, 16, 10, 0.55)' : 'rgba(72, 50, 30, 0.35)';
    albedo.fillRect(0, y, size, 2);
    for (let grainLine = 0; grainLine < 26; grainLine += 1) {
      albedo.globalAlpha = 0.06 + random() * 0.13;
      albedo.strokeStyle = random() > 0.5 ? '#1d130c' : '#6b4a2c';
      albedo.lineWidth = 0.6 + random() * 2.2;
      albedo.beginPath();
      const offsetY = y + random() * (size / 4);
      albedo.moveTo(0, offsetY);
      for (let x = 0; x <= size; x += size / 6) {
        albedo.lineTo(x, offsetY + Math.sin((x / size) * Math.PI * 3 + grainLine) * (1.2 + random() * 2.6));
      }
      albedo.stroke();
    }
  }
  albedo.restore();
  pores(albedo, size, '#140d08', 90, 44);
  grain(albedo, size, 12, 44);

  const bump = bumpCanvas.context;
  bump.fillStyle = '#808080';
  bump.fillRect(0, 0, size, size);
  bump.save();
  for (let plank = 0; plank < 4; plank += 1) {
    ctxBumpGroove(bump, size, plank);
  }
  bump.restore();
  grain(bump, size, 38, 44);

  const rough = roughCanvas.context;
  rough.fillStyle = '#c4c4c4';
  rough.fillRect(0, 0, size, size);
  grain(rough, size, 22, 7);

  return {
    albedo: finish(albedoCanvas.canvas, true),
    bump: finish(bumpCanvas.canvas, false),
    roughness: finish(roughCanvas.canvas, false),
    emissive: fallbackTexture(0),
  };
}

function ctxBumpGroove(context: CanvasRenderingContext2D, size: number, plank: number): void {
  const y = (plank / 4) * size;
  context.fillStyle = '#3c3c3c';
  context.fillRect(0, y, size, 3);
}

export function createStoneTextures(): TileTextures {
  const albedoCanvas = createProceduralCanvas();
  const bumpCanvas = createProceduralCanvas();
  if (!albedoCanvas || !bumpCanvas) return emptyTileTextures();
  const size = TEXTURE_SIZE;
  const albedo = albedoCanvas.context;
  const bump = bumpCanvas.context;
  const random = seededRandom(55);

  albedo.fillStyle = '#211a1d';
  albedo.fillRect(0, 0, size, size);
  bump.fillStyle = '#7a7a7a';
  bump.fillRect(0, 0, size, size);

  const rows = 6;
  const brickHeight = size / rows;
  for (let row = 0; row < rows; row += 1) {
    const offset = row % 2 === 0 ? 0 : size / 8;
    for (let column = -1; column < 4; column += 1) {
      const x = column * (size / 4) + offset;
      const y = row * brickHeight;
      const shade = 34 + Math.floor(random() * 22);
      albedo.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade + 2})`;
      albedo.fillRect(x + 2, y + 2, size / 4 - 4, brickHeight - 4);
      const bumpShade = 120 + Math.floor(random() * 40);
      bump.fillStyle = `rgb(${bumpShade}, ${bumpShade}, ${bumpShade})`;
      bump.fillRect(x + 2, y + 2, size / 4 - 4, brickHeight - 4);
    }
  }
  grain(albedo, size, 26, 33);
  grain(bump, size, 40, 33);

  return {
    albedo: finish(albedoCanvas.canvas, true),
    bump: finish(bumpCanvas.canvas, false),
    roughness: fallbackTexture(210),
    emissive: fallbackTexture(0),
  };
}

export function createEmberSprite(): THREE.Texture {
  const canvas = createProceduralCanvas(128);
  if (!canvas) return fallbackTexture(255);
  const context = canvas.context;
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255, 246, 214, 1)');
  gradient.addColorStop(0.25, 'rgba(255, 196, 104, 0.95)');
  gradient.addColorStop(0.6, 'rgba(255, 108, 42, 0.45)');
  gradient.addColorStop(1, 'rgba(120, 30, 0, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createFlameTexture(): THREE.Texture {
  const canvas = createProceduralCanvas(128);
  if (!canvas) return fallbackTexture(255);
  const context = canvas.context;
  context.clearRect(0, 0, 128, 128);
  const gradient = context.createRadialGradient(64, 78, 4, 64, 64, 60);
  gradient.addColorStop(0, 'rgba(255, 255, 236, 1)');
  gradient.addColorStop(0.35, 'rgba(255, 210, 120, 0.9)');
  gradient.addColorStop(0.7, 'rgba(255, 120, 40, 0.5)');
  gradient.addColorStop(1, 'rgba(180, 40, 0, 0)');
  context.fillStyle = gradient;
  context.beginPath();
  context.ellipse(64, 64, 40, 58, 0, 0, Math.PI * 2);
  context.fill();
  const texture = new THREE.CanvasTexture(canvas.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

const emblemCache = new Map<string, THREE.Texture>();

export function createCoordinateTexture(text: string, accent: string): THREE.Texture {
  const key = `coord-${text}-${accent}`;
  const cached = emblemCache.get(key);
  if (cached) return cached;
  const canvas = createProceduralCanvas(64);
  if (!canvas) {
    const fallback = fallbackTexture(211);
    emblemCache.set(key, fallback);
    return fallback;
  }
  const { canvas: element, context } = canvas;
  context.clearRect(0, 0, 64, 64);
  context.font = 'bold 44px "Cinzel", "Playfair Display", Georgia, serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineWidth = 6;
  context.strokeStyle = 'rgba(8, 6, 10, 0.85)';
  context.strokeText(text, 32, 34);
  context.fillStyle = accent;
  context.fillText(text, 32, 34);
  const texture = new THREE.CanvasTexture(element);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  emblemCache.set(key, texture);
  return texture;
}

export interface EmblemStyle {
  plaque: string;
  border: string;
  glyph: string;
  glow: string;
}

export const EMBLEM_STYLES: Record<'w' | 'b', EmblemStyle> = {
  w: { plaque: '#f4ead4', border: '#c9a24c', glyph: '#241c14', glow: 'rgba(255, 236, 190, 0.55)' },
  b: { plaque: '#140e14', border: '#ff3b1f', glyph: '#ffbe8c', glow: 'rgba(255, 90, 45, 0.65)' },
};

export function emblemStyle(color: 'w' | 'b'): EmblemStyle {
  return EMBLEM_STYLES[color];
}

export function createEmblemTexture(glyph: string, color: 'w' | 'b'): THREE.Texture {
  const style = EMBLEM_STYLES[color];
  const key = `medallion-${glyph}-${color}`;
  const cached = emblemCache.get(key);
  if (cached) return cached;
  const canvas = createProceduralCanvas(128);
  if (!canvas) {
    const fallback = fallbackTexture(210);
    emblemCache.set(key, fallback);
    return fallback;
  }
  const { canvas: element, context } = canvas;
  context.clearRect(0, 0, 128, 128);
  context.beginPath();
  context.arc(64, 64, 60, 0, Math.PI * 2);
  context.fillStyle = style.border;
  context.fill();
  context.beginPath();
  context.arc(64, 64, 52, 0, Math.PI * 2);
  context.fillStyle = style.plaque;
  context.fill();
  context.lineWidth = 2.5;
  context.strokeStyle = style.glow;
  context.stroke();
  context.beginPath();
  context.arc(64, 56, 44, Math.PI * 1.15, Math.PI * 1.85);
  context.lineWidth = 3;
  context.strokeStyle = style.glow;
  context.stroke();
  context.font = 'bold 62px "Cinzel", "Playfair Display", Georgia, serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  if (color === 'b') {
    context.shadowColor = style.border;
    context.shadowBlur = 12;
  }
  context.fillStyle = style.glyph;
  context.fillText(glyph, 64, 66);
  context.shadowBlur = 0;
  const texture = new THREE.CanvasTexture(element);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  emblemCache.set(key, texture);
  return texture;
}

export type GroundKind = 'grass' | 'wheat' | 'sand' | 'obsidian' | 'stone';

export const GROUND_KINDS: Record<GroundKind, { albedo: [string, string]; dirt: string; accent: string; roughness: number }> = {
  grass: { albedo: ['#5c6b33', '#3f4f28'], dirt: '#6d5a3a', accent: '#d9c46a', roughness: 0.92 },
  wheat: { albedo: ['#a98b44', '#8a6c31'], dirt: '#6f5227', accent: '#d8bd6f', roughness: 0.86 },
  sand: { albedo: ['#d8c096', '#bd9f6f'], dirt: '#a08a63', accent: '#efe0bd', roughness: 0.74 },
  obsidian: { albedo: ['#2a2730', '#17151b'], dirt: '#3a3540', accent: '#6f6a7d', roughness: 0.58 },
  stone: { albedo: ['#6f6a63', '#524c46'], dirt: '#463f3a', accent: '#8a8377', roughness: 0.8 },
};

function groundBlades(
  albedo: CanvasRenderingContext2D,
  bump: CanvasRenderingContext2D,
  size: number,
  count: number,
  colors: string[],
  seed: number,
): void {
  const random = seededRandom(seed);
  for (let index = 0; index < count; index += 1) {
    const x = random() * size;
    const y = random() * size;
    const height = 3 + random() * 9;
    const lean = (random() - 0.5) * 5;
    albedo.strokeStyle = colors[Math.floor(random() * colors.length)];
    albedo.globalAlpha = 0.35 + random() * 0.5;
    albedo.lineWidth = 0.7 + random() * 1.5;
    albedo.beginPath();
    albedo.moveTo(x, y);
    albedo.quadraticCurveTo(x + lean * 0.5, y - height * 0.6, x + lean, y - height);
    albedo.stroke();
    bump.strokeStyle = `rgb(${150 + Math.floor(random() * 70)}, ${150 + Math.floor(random() * 70)}, ${150 + Math.floor(random() * 70)})`;
    bump.globalAlpha = 0.6;
    bump.lineWidth = 1.3;
    bump.beginPath();
    bump.moveTo(x, y);
    bump.quadraticCurveTo(x + lean * 0.5, y - height * 0.6, x + lean, y - height);
    bump.stroke();
  }
  albedo.globalAlpha = 1;
  bump.globalAlpha = 1;
}

function groundFurrows(
  albedo: CanvasRenderingContext2D,
  bump: CanvasRenderingContext2D,
  size: number,
  seed: number,
): void {
  const random = seededRandom(seed);
  const rows = 14;
  for (let row = 0; row < rows; row += 1) {
    const y = (row / rows) * size + random() * 3;
    const dark = 60 + Math.floor(random() * 30);
    albedo.strokeStyle = `rgba(${dark}, ${dark - 12}, ${dark - 30}, 0.55)`;
    albedo.lineWidth = 2.5 + random() * 2.5;
    albedo.beginPath();
    albedo.moveTo(0, y);
    albedo.lineTo(size, y + (random() - 0.5) * 5);
    albedo.stroke();
    bump.strokeStyle = `rgb(${90 + Math.floor(random() * 40)}, ${90 + Math.floor(random() * 40)}, ${90 + Math.floor(random() * 40)})`;
    bump.lineWidth = 4;
    bump.beginPath();
    bump.moveTo(0, y);
    bump.lineTo(size, y + (random() - 0.5) * 5);
    bump.stroke();
  }
}

function groundRipples(
  albedo: CanvasRenderingContext2D,
  bump: CanvasRenderingContext2D,
  size: number,
  seed: number,
): void {
  const random = seededRandom(seed);
  for (let band = 0; band < 26; band += 1) {
    const y = (band / 26) * size;
    albedo.strokeStyle = band % 2 === 0 ? 'rgba(255, 245, 220, 0.12)' : 'rgba(120, 98, 66, 0.14)';
    albedo.lineWidth = 1.6 + random() * 3;
    albedo.beginPath();
    for (let x = 0; x <= size; x += 8) {
      const wave = y + Math.sin((x / size) * Math.PI * 4 + band * 0.7) * 3.2;
      if (x === 0) albedo.moveTo(x, wave);
      else albedo.lineTo(x, wave);
    }
    albedo.stroke();
    bump.strokeStyle = band % 2 === 0 ? '#b4b4b4' : '#6a6a6a';
    bump.lineWidth = 3;
    bump.beginPath();
    for (let x = 0; x <= size; x += 8) {
      const wave = y + Math.sin((x / size) * Math.PI * 4 + band * 0.7) * 3.2;
      if (x === 0) bump.moveTo(x, wave);
      else bump.lineTo(x, wave);
    }
    bump.stroke();
  }
}

function groundFlags(
  albedo: CanvasRenderingContext2D,
  bump: CanvasRenderingContext2D,
  size: number,
  seed: number,
): void {
  const random = seededRandom(seed);
  const rows = 4;
  const cell = size / rows;
  for (let row = 0; row < rows; row += 1) {
    const offset = row % 2 === 0 ? 0 : cell / 2;
    for (let column = -1; column <= rows; column += 1) {
      const x = column * cell + offset;
      const y = row * cell;
      const shade = 70 + Math.floor(random() * 26);
      albedo.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 10})`;
      albedo.fillRect(x + 2, y + 2, cell - 4, cell - 4);
      const height = 120 + Math.floor(random() * 50);
      bump.fillStyle = `rgb(${height}, ${height}, ${height})`;
      bump.fillRect(x + 2, y + 2, cell - 4, cell - 4);
      albedo.strokeStyle = 'rgba(28, 24, 22, 0.55)';
      albedo.lineWidth = 2;
      albedo.strokeRect(x + 2, y + 2, cell - 4, cell - 4);
    }
  }
}

export function createGroundTextures(kind: GroundKind): TileTextures {
  const albedoCanvas = createProceduralCanvas();
  const bumpCanvas = createProceduralCanvas();
  const roughCanvas = createProceduralCanvas();
  if (!albedoCanvas || !bumpCanvas || !roughCanvas) return emptyTileTextures();
  const size = TEXTURE_SIZE;
  const spec = GROUND_KINDS[kind];
  const albedo = albedoCanvas.context;
  const bump = bumpCanvas.context;
  const rough = roughCanvas.context;

  const base = albedo.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, spec.albedo[0]);
  base.addColorStop(1, spec.albedo[1]);
  albedo.fillStyle = base;
  albedo.fillRect(0, 0, size, size);
  bump.fillStyle = '#808080';
  bump.fillRect(0, 0, size, size);

  mottle(albedo, size, spec.dirt, 0.24, 18, 71);
  mottle(bump, size, '#5f5f5f', 0.3, 16, 71);

  if (kind === 'grass') {
    groundBlades(albedo, bump, size, 900, ['#76853f', '#94a352', '#4a5a2b', '#b9c374'], 511);
    mottle(albedo, size, spec.accent, 0.14, 26, 913);
  } else if (kind === 'wheat') {
    groundFurrows(albedo, bump, size, 331);
    groundBlades(albedo, bump, size, 620, ['#d6bc72', '#b9974a', '#e7d293'], 337);
  } else if (kind === 'sand') {
    groundRipples(albedo, bump, size, 97);
    pores(albedo, size, '#8f7a55', 420, 113);
  } else if (kind === 'obsidian') {
    cracks(albedo, size, '#0b0910', 12, 271);
    mottle(albedo, size, spec.accent, 0.12, 14, 733);
    groundFlags(albedo, bump, size, 47);
  } else {
    groundFlags(albedo, bump, size, 47);
    pores(albedo, size, '#3d3731', 300, 59);
  }

  grain(albedo, size, kind === 'sand' ? 14 : 22, 17);
  grain(bump, size, 34, 17);

  const shade = Math.round(spec.roughness * 255);
  rough.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
  rough.fillRect(0, 0, size, size);
  grain(rough, size, 26, 991);

  return {
    albedo: finish(albedoCanvas.canvas, true),
    bump: finish(bumpCanvas.canvas, false),
    roughness: finish(roughCanvas.canvas, false),
    emissive: fallbackTexture(0),
  };
}
