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

function drawRune(context: CanvasRenderingContext2D, x: number, y: number, scale: number, stroke: string): void {
  context.strokeStyle = stroke;
  context.lineWidth = Math.max(1.2, scale * 0.14);
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(x, y - scale);
  context.lineTo(x, y + scale);
  context.moveTo(x - scale * 0.72, y - scale * 0.35);
  context.lineTo(x, y + scale * 0.2);
  context.lineTo(x + scale * 0.72, y - scale * 0.35);
  context.moveTo(x - scale * 0.6, y + scale * 0.72);
  context.lineTo(x + scale * 0.6, y + scale * 0.72);
  context.stroke();
  context.beginPath();
  context.arc(x, y, scale * 1.35, 0, Math.PI * 2);
  context.lineWidth = Math.max(0.8, scale * 0.07);
  context.stroke();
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

export function createMarbleTextures(): TileTextures {
  const albedoCanvas = createProceduralCanvas();
  const bumpCanvas = createProceduralCanvas();
  const roughCanvas = createProceduralCanvas();
  if (!albedoCanvas || !bumpCanvas || !roughCanvas) return emptyTileTextures();
  const size = TEXTURE_SIZE;

  const albedo = albedoCanvas.context;
  const gradient = albedo.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, '#efe7d4');
  gradient.addColorStop(0.5, '#ddd2b8');
  gradient.addColorStop(1, '#cfc2a4');
  albedo.fillStyle = gradient;
  albedo.fillRect(0, 0, size, size);
  drawVeins(albedo, size, 7, '#d8b76a', 26);
  drawVeins(albedo, size, 23, '#8d7a55', 18);
  grain(albedo, size, 14, 91);
  albedo.strokeStyle = 'rgba(96, 82, 58, 0.35)';
  albedo.lineWidth = 3;
  albedo.strokeRect(6, 6, size - 12, size - 12);

  const bump = bumpCanvas.context;
  bump.fillStyle = '#808080';
  bump.fillRect(0, 0, size, size);
  drawVeins(bump, size, 7, '#c8c8c8', 26);
  grain(bump, size, 46, 91);
  bump.strokeStyle = '#3a3a3a';
  bump.lineWidth = 4;
  bump.strokeRect(6, 6, size - 12, size - 12);

  const rough = roughCanvas.context;
  rough.fillStyle = '#b4b4b4';
  rough.fillRect(0, 0, size, size);
  drawVeins(rough, size, 7, '#8c8c8c', 26);
  grain(rough, size, 30, 12);

  return {
    albedo: finish(albedoCanvas.canvas, true),
    bump: finish(bumpCanvas.canvas, false),
    roughness: finish(roughCanvas.canvas, false),
    emissive: fallbackTexture(0),
  };
}

export function createObsidianTextures(): TileTextures {
  const albedoCanvas = createProceduralCanvas();
  const bumpCanvas = createProceduralCanvas();
  const roughCanvas = createProceduralCanvas();
  const emissiveCanvas = createProceduralCanvas();
  if (!albedoCanvas || !bumpCanvas || !roughCanvas || !emissiveCanvas) return emptyTileTextures();
  const size = TEXTURE_SIZE;

  const albedo = albedoCanvas.context;
  const gradient = albedo.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, '#241d2a');
  gradient.addColorStop(0.55, '#171219');
  gradient.addColorStop(1, '#0e0b11');
  albedo.fillStyle = gradient;
  albedo.fillRect(0, 0, size, size);
  drawVeins(albedo, size, 41, '#4b3d55', 14);
  grain(albedo, size, 10, 63);
  albedo.fillStyle = '#dfd2e8';

  const bump = bumpCanvas.context;
  bump.fillStyle = '#7a7a7a';
  bump.fillRect(0, 0, size, size);
  grain(bump, size, 26, 63);

  const rough = roughCanvas.context;
  rough.fillStyle = '#4a4a4a';
  rough.fillRect(0, 0, size, size);
  grain(rough, size, 18, 5);

  const emissive = emissiveCanvas.context;
  emissive.fillStyle = '#000000';
  emissive.fillRect(0, 0, size, size);

  const random = seededRandom(17);
  const runePositions = [
    [size * 0.32, size * 0.3],
    [size * 0.7, size * 0.24],
    [size * 0.5, size * 0.62],
    [size * 0.24, size * 0.74],
    [size * 0.78, size * 0.68],
  ];
  for (const [x, y] of runePositions) {
    const scale = size * (0.045 + random() * 0.03);
    drawRune(albedo, x, y, scale, 'rgba(198, 176, 214, 0.55)');
    drawRune(bump, x, y, scale, '#e6e6e6');
    drawRune(rough, x, y, scale, '#2e2e2e');
    drawRune(emissive, x, y, scale, 'rgba(122, 108, 255, 0.85)');
  }

  albedo.strokeStyle = 'rgba(126, 108, 148, 0.35)';
  albedo.lineWidth = 3;
  albedo.strokeRect(6, 6, size - 12, size - 12);
  emissive.strokeStyle = 'rgba(88, 74, 190, 0.35)';
  emissive.lineWidth = 3;
  emissive.strokeRect(6, 6, size - 12, size - 12);

  return {
    albedo: finish(albedoCanvas.canvas, true),
    bump: finish(bumpCanvas.canvas, false),
    roughness: finish(roughCanvas.canvas, false),
    emissive: finish(emissiveCanvas.canvas, true),
  };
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

export function createEmblemTexture(glyph: string, accent: string): THREE.Texture {
  const key = `${glyph}-${accent}`;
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
  context.moveTo(22, 6);
  context.lineTo(106, 6);
  context.quadraticCurveTo(122, 6, 122, 22);
  context.lineTo(122, 106);
  context.quadraticCurveTo(122, 122, 106, 122);
  context.lineTo(22, 122);
  context.quadraticCurveTo(6, 122, 6, 106);
  context.lineTo(6, 22);
  context.quadraticCurveTo(6, 6, 22, 6);
  context.closePath();
  context.fillStyle = 'rgba(10, 8, 13, 0.82)';
  context.fill();
  context.lineWidth = 4;
  context.strokeStyle = accent;
  context.stroke();
  context.font = 'bold 80px "Cinzel", "Playfair Display", Georgia, serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = accent;
  context.fillText(glyph, 64, 68);
  const texture = new THREE.CanvasTexture(element);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  emblemCache.set(key, texture);
  return texture;
}
