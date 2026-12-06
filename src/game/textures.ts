import * as THREE from 'three';
import { heightCanvasToNormalMap } from './terrainVisuals';
import type { DinoColorMeta, DinoPatternId } from './types';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function createSeededRand(initialSeed: number): () => number {
  let seed = initialSeed | 0;
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createDinoScaleTextures(
  color: DinoColorMeta,
  pattern: DinoPatternId,
  maxAnisotropy: number
): {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [albedoCanvas, ctx] = makeCanvas(size, size);
  const [bumpCanvas, bctx] = makeCanvas(size, size);
  const [roughCanvas, rctx] = makeCanvas(size, size);
  const rand = createSeededRand(
    color.id.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 1337)
  );

  // Natural reptilian counter-shading: rich dorsal shadow -> vibrant flank -> warm cream underbelly
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, color.secondary);
  grad.addColorStop(0.28, color.primary);
  grad.addColorStop(0.68, color.primary);
  grad.addColorStop(0.86, color.belly);
  grad.addColorStop(1, color.belly);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle organic mottling & skin folds across the hide
  for (let i = 0; i < 85; i++) {
    const mx = rand() * size;
    const my = rand() * size * 0.85;
    const rx = 18 + rand() * 44;
    const ry = 10 + rand() * 24;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(0, 0, 0, 0.085)' : 'rgba(255, 250, 230, 0.06)';
    ctx.beginPath();
    ctx.ellipse(mx, my, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Deep crevice base for bump and matte roughness map
  bctx.fillStyle = '#3c3c3c';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#d8d8d8'; // Rough crevices (~0.85)
  rctx.fillRect(0, 0, size, size);

  // Subtle skin-fold crease lines (muscular rib/flank wrinkles)
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  bctx.strokeStyle = '#262626';
  for (let i = 0; i < 16; i++) {
    const x0 = rand() * size;
    const y0 = size * 0.14 + rand() * size * 0.65;
    const len = 36 + rand() * 58;
    const tilt = (rand() - 0.5) * 0.7;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 + len * 0.4, y0 + 14, x0 + len * tilt, y0 + len);
    ctx.stroke();

    bctx.lineWidth = 3;
    bctx.beginPath();
    bctx.moveTo(x0, y0);
    bctx.quadraticCurveTo(x0 + len * 0.4, y0 + 14, x0 + len * tilt, y0 + len);
    bctx.stroke();
  }

  // Organic multi-sized pebbled reptilian scales (larger scutes dorsally, finer scales laterally)
  const rows = 34;
  const cols = 34;
  const cellW = size / cols;
  const cellH = size / rows;
  for (let row = 0; row <= rows; row++) {
    const vNorm = row / rows;
    // Slightly larger scales along the upper flank/back, tighter belly scutes near bottom
    const sizeFactor = vNorm < 0.25 ? 1.08 : vNorm > 0.8 ? 0.84 : 0.96;
    for (let col = 0; col <= cols; col++) {
      const jitterX = (rand() - 0.5) * cellW * 0.34;
      const jitterY = (rand() - 0.5) * cellH * 0.34;
      const cx = col * cellW + (row % 2 === 0 ? 0 : cellW * 0.5) + jitterX;
      const cy = row * cellH + jitterY;
      const rx = cellW * (0.39 + rand() * 0.13) * sizeFactor;
      const ry = cellH * (0.37 + rand() * 0.14) * sizeFactor;
      const rot = (rand() - 0.5) * 0.55;

      // Subtle scale color variation (organic tonal depth)
      const shadeRoll = rand();
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle =
        shadeRoll < 0.32
          ? 'rgba(255, 250, 232, 0.085)'
          : shadeRoll < 0.68
            ? 'rgba(0, 0, 0, 0.095)'
            : 'rgba(0, 0, 0, 0.03)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();

      // Domed scale relief in bumpMap
      const bg = bctx.createRadialGradient(
        cx - rx * 0.2,
        cy - ry * 0.2,
        0.8,
        cx,
        cy,
        Math.max(rx, ry)
      );
      bg.addColorStop(0, '#f0f0f0');
      bg.addColorStop(0.62, '#a8a8a8');
      bg.addColorStop(1, '#2a2a2a');
      bctx.fillStyle = bg;
      bctx.beginPath();
      bctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
      bctx.fill();

      // Slightly glossier leathery crown on each scale in roughnessMap (~0.52 crown vs 0.85 crease)
      const rg = rctx.createRadialGradient(cx, cy, 0.5, cx, cy, Math.max(rx, ry));
      rg.addColorStop(0, '#858585');
      rg.addColorStop(0.75, '#b8b8b8');
      rg.addColorStop(1, '#e0e0e0');
      rctx.fillStyle = rg;
      rctx.beginPath();
      rctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
      rctx.fill();
    }
  }

  // Prominent osteoderm tubercles scattered near upper spine (top 22% of UVs)
  for (let i = 0; i < 38; i++) {
    const ox = rand() * size;
    const oy = rand() * size * 0.24;
    const r = 4.5 + rand() * 4.5;
    ctx.fillStyle = 'rgba(255, 248, 224, 0.14)';
    ctx.beginPath();
    ctx.arc(ox, oy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const obg = bctx.createRadialGradient(ox - 1, oy - 1, 1, ox, oy, r);
    obg.addColorStop(0, '#ffffff');
    obg.addColorStop(0.7, '#b5b5b5');
    obg.addColorStop(1, '#282828');
    bctx.fillStyle = obg;
    bctx.beginPath();
    bctx.arc(ox, oy, r, 0, Math.PI * 2);
    bctx.fill();
  }

  // Naturalistic camouflage patterns layered with feathered edges
  if (pattern === 'stripes') {
    ctx.fillStyle = color.secondary;
    ctx.globalAlpha = 0.56;
    for (let i = 0; i < 8; i++) {
      const baseX = i * 64 + 14;
      ctx.beginPath();
      ctx.moveTo(baseX - 8, 0);
      ctx.lineTo(baseX + 26, 0);
      ctx.quadraticCurveTo(baseX + 34, size * 0.26, baseX + 12, size * 0.52);
      ctx.quadraticCurveTo(baseX - 4, size * 0.66, baseX - 10, size * 0.72);
      ctx.quadraticCurveTo(baseX - 18, size * 0.44, baseX - 4, size * 0.22);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (pattern === 'spots') {
    for (let i = 0; i < 36; i++) {
      const sx = rand() * size;
      const sy = rand() * size * 0.72;
      const sr = 9 + rand() * 14;
      // Rosette dark rim + slightly lighter center
      ctx.fillStyle = color.secondary;
      ctx.globalAlpha = 0.52;
      ctx.beginPath();
      ctx.ellipse(sx, sy, sr, sr * 0.76, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = color.accent;
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.ellipse(sx, sy, sr * 0.46, sr * 0.36, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (pattern === 'crest') {
    // Natural prehistoric war-paint flank band & dorsal chevrons
    ctx.fillStyle = color.accent;
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 10; i++) {
      const x = i * 52 + 12;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 22, 62);
      ctx.lineTo(x + 4, 48);
      ctx.lineTo(x - 16, 66);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 0.35;
    ctx.fillRect(0, size * 0.38, size, size * 0.075);
    ctx.globalAlpha = 1;
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const normalMap = heightCanvasToNormalMap(bumpCanvas, 2.7, maxAnisotropy);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, normalMap, roughnessMap };
}

/**
 * Natural striated keratin texture for horns, claws, beaks, and teeth
 * (weathered dark bone base transitioning smoothly to worn ivory tips).
 */
export function createHornTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  const [b, bctx] = makeCanvas(size, size);

  const grad = ctx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0, '#5a4c3a');
  grad.addColorStop(0.28, '#a6967a');
  grad.addColorStop(0.7, '#e2d7be');
  grad.addColorStop(1, '#f7f1e1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Subtle keratin growth rings & longitudinal grooves
  for (let y = 0; y < size; y += 7) {
    ctx.fillStyle = 'rgba(40, 30, 20, 0.14)';
    ctx.fillRect(0, y, size, 2);
    bctx.fillStyle = '#555555';
    bctx.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += 9) {
    ctx.fillStyle = 'rgba(255, 250, 235, 0.08)';
    ctx.fillRect(x, 0, 2, size);
    bctx.fillStyle = '#a8a8a8';
    bctx.fillRect(x, 0, 2, size);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Fierce reptilian iris texture with limbal ring, radial golden fibers, vertical slit pupil, and wet glint.
 */
export function createReptileEyeTexture(
  irisHex = '#f59e0b',
  isPredator = true
): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Sclera / dark socket rim
  ctx.fillStyle = '#231c14';
  ctx.fillRect(0, 0, size, size);

  // Glowing golden-amber iris
  const irisGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.44);
  irisGrad.addColorStop(0, '#fef08a');
  irisGrad.addColorStop(0.55, irisHex);
  irisGrad.addColorStop(0.88, '#92400e');
  irisGrad.addColorStop(1, '#1c1208');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.44, 0, Math.PI * 2);
  ctx.fill();

  // Radial iris striations
  ctx.strokeStyle = 'rgba(65, 25, 5, 0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
    ctx.lineTo(cx + Math.cos(a) * (size * 0.41), cy + Math.sin(a) * (size * 0.41));
    ctx.stroke();
  }

  // Reptilian vertical slit pupil for predators, rounded-oval pupil for herbivores
  ctx.fillStyle = '#07080a';
  ctx.beginPath();
  if (isPredator) {
    ctx.ellipse(cx, cy, size * 0.085, size * 0.31, 0, 0, Math.PI * 2);
  } else {
    ctx.ellipse(cx, cy, size * 0.16, size * 0.19, 0, 0, Math.PI * 2);
  }
  ctx.fill();

  // Crisp wet cornea specular highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.arc(cx - size * 0.13, cy - size * 0.13, size * 0.07, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTrailTextures(
  pathHex: string,
  groundHex: string,
  maxAnisotropy: number,
  wetness = 0.25,
  puddleCount = 5
): {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [albedoCanvas, ctx] = makeCanvas(size, size);
  const [heightCanvas, hctx] = makeCanvas(size, size);
  const [roughCanvas, rctx] = makeCanvas(size, size);

  ctx.fillStyle = pathHex;
  ctx.fillRect(0, 0, size, size);

  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, size, size);

  // Base matte soil roughness (slightly glossier in wet/rainy biomes)
  const baseRoughVal = Math.round((0.88 - wetness * 0.2) * 255);
  rctx.fillStyle = `rgb(${baseRoughVal},${baseRoughVal},${baseRoughVal})`;
  rctx.fillRect(0, 0, size, size);

  const rand = createSeededRand(48271);

  // Organic wavy mossy verge edges along both sides of the trail (no flat ruler-straight strips!)
  for (const isRight of [false, true]) {
    ctx.save();
    ctx.beginPath();
    const edgeX = isRight ? size : 0;
    const dir = isRight ? -1 : 1;
    ctx.moveTo(edgeX, 0);
    for (let y = 0; y <= size; y += 16) {
      const wave =
        Math.sin((y / size) * Math.PI * 4 + (isRight ? 1.7 : 0)) * 18 +
        Math.cos((y / size) * Math.PI * 8) * 9;
      ctx.lineTo(edgeX + dir * (size * 0.14 + wave), y);
    }
    ctx.lineTo(edgeX, size);
    ctx.closePath();
    const vergeGrad = ctx.createLinearGradient(edgeX, 0, edgeX + dir * size * 0.19, 0);
    vergeGrad.addColorStop(0, groundHex);
    vergeGrad.addColorStop(0.68, groundHex);
    vergeGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = vergeGrad;
    ctx.fill();
    ctx.restore();
  }

  // Soft multi-layer mottled earth & packed clay patches
  for (let i = 0; i < 110; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 18 + rand() * 44;
    const ry = 12 + rand() * 32;
    const rot = rand() * Math.PI;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,248,225,0.065)' : 'rgba(20,14,8,0.075)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();

    hctx.fillStyle = i % 2 === 0 ? 'rgba(165,165,165,0.22)' : 'rgba(92,92,92,0.22)';
    hctx.beginPath();
    hctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    hctx.fill();
  }

  // Exposed gnarly root ridges creeping in from the trail edges
  for (let i = 0; i < 14; i++) {
    const onRight = i % 2 === 0;
    const x0 = onRight ? size - 4 : 4;
    const y0 = rand() * size;
    const reach = 42 + rand() * 58;
    const xEnd = onRight ? size - reach : reach;
    const yEnd = y0 + (rand() - 0.5) * 44;

    ctx.strokeStyle = 'rgba(42, 28, 16, 0.34)';
    ctx.lineWidth = 4 + rand() * 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + xEnd) * 0.5, y0 + (rand() - 0.5) * 26, xEnd, yEnd);
    ctx.stroke();

    hctx.strokeStyle = 'rgba(225, 225, 225, 0.65)';
    hctx.lineWidth = 5.5;
    hctx.beginPath();
    hctx.moveTo(x0, y0);
    hctx.quadraticCurveTo((x0 + xEnd) * 0.5, y0 + (rand() - 0.5) * 26, xEnd, yEnd);
    hctx.stroke();
  }

  // Smooth river pebbles & crisp gravel relief for realistic grazing-angle specular catch
  for (let i = 0; i < 680; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.4 + rand() * 4.4;
    const bright = rand() > 0.48;
    ctx.fillStyle = bright ? 'rgba(245,238,220,0.11)' : 'rgba(24,18,12,0.13)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.68 + rand() * 0.35), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    hctx.fillStyle = bright ? 'rgba(218,218,218,0.55)' : 'rgba(68,68,68,0.48)';
    hctx.beginPath();
    hctx.arc(x, y, r, 0, Math.PI * 2);
    hctx.fill();
  }

  // Glossy damp mud/rain puddles (low roughness in roughnessMap, darker damp albedo)
  for (let i = 0; i < puddleCount; i++) {
    const px = size * (0.2 + rand() * 0.6);
    const py = rand() * size;
    const rx = 20 + rand() * 38;
    const ry = 14 + rand() * 28;
    const rot = rand() * Math.PI;

    const pAlbedo = ctx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
    pAlbedo.addColorStop(0, 'rgba(18, 22, 18, 0.36)');
    pAlbedo.addColorStop(0.7, 'rgba(26, 28, 22, 0.18)');
    pAlbedo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = pAlbedo;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();

    // Very smooth mirror-like puddle center in roughnessMap (~0.14 roughness)
    const pRough = rctx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
    pRough.addColorStop(0, 'rgba(32, 32, 32, 0.95)');
    pRough.addColorStop(0.72, 'rgba(72, 72, 72, 0.72)');
    pRough.addColorStop(1, 'rgba(210, 210, 210, 0)');
    rctx.fillStyle = pRough;
    rctx.beginPath();
    rctx.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2);
    rctx.fill();

    // Flat water surface in heightmap
    hctx.fillStyle = 'rgba(116, 116, 116, 0.85)';
    hctx.beginPath();
    hctx.ellipse(px, py, rx * 0.85, ry * 0.85, rot, 0, Math.PI * 2);
    hctx.fill();
  }

  // Subtle longitudinal worn trail tracks along the running lanes
  ctx.fillStyle = 'rgba(24,18,10,0.05)';
  ctx.fillRect(size * 0.25, 0, size * 0.055, size);
  ctx.fillRect(size * 0.472, 0, size * 0.055, size);
  ctx.fillRect(size * 0.695, 0, size * 0.055, size);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const normalMap = heightCanvasToNormalMap(heightCanvas, 2.4, maxAnisotropy);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, normalMap, roughnessMap };
}

export function createBarkTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  const [b, bctx] = makeCanvas(size, size);

  ctx.fillStyle = '#5c4028';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 42; i++) {
    const x = (i * 19) % size;
    const w = 3 + (i % 4) * 2;
    ctx.fillStyle = i % 3 === 0 ? '#432d1b' : '#6f4e32';
    ctx.fillRect(x, 0, w, size);
    bctx.fillStyle = i % 3 === 0 ? '#3a3a3a' : '#b2b2b2';
    bctx.fillRect(x, 0, w, size);
  }

  // Patches of lush green moss
  ctx.fillStyle = 'rgba(72, 128, 52, 0.35)';
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.arc((i * 37) % size, (i * 29) % size, 7 + (i % 5) * 2, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createRockPbrTextures(
  baseHex: string,
  mossHex: string,
  maxAnisotropy: number
): {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const [albedoCanvas, ctx] = makeCanvas(size, size);
  const [heightCanvas, hctx] = makeCanvas(size, size);
  const [roughCanvas, rctx] = makeCanvas(size, size);
  const rand = createSeededRand(7331);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#dadada';
  rctx.fillRect(0, 0, size, size);

  // Horizontal sedimentary rock bands
  for (let i = 0; i < 24; i++) {
    const y = (i / 24) * size;
    const h = 4 + rand() * 14;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,250,240,0.08)' : 'rgba(15,12,10,0.12)';
    ctx.fillRect(0, y, size, h);
    hctx.fillStyle = i % 2 === 0 ? 'rgba(205,205,205,0.28)' : 'rgba(60,60,60,0.28)';
    hctx.fillRect(0, y, size, h);
  }

  // Mineral grain & chipped stone cavities
  for (let i = 0; i < 340; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 2 + rand() * 10;
    const ry = 1.5 + rand() * 6;
    const rot = (rand() - 0.5) * 0.8;
    const bright = rand() > 0.45;
    ctx.fillStyle = bright ? 'rgba(248,244,232,0.09)' : 'rgba(18,16,14,0.14)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();

    hctx.fillStyle = bright ? 'rgba(220,220,220,0.42)' : 'rgba(42,42,42,0.44)';
    hctx.beginPath();
    hctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    hctx.fill();
  }

  // Sharp tectonic crack seams
  for (let i = 0; i < 14; i++) {
    let cx = rand() * size;
    let cy = rand() * size;
    ctx.strokeStyle = 'rgba(12, 10, 8, 0.34)';
    ctx.lineWidth = 1.4;
    hctx.strokeStyle = '#1d1d1d';
    hctx.lineWidth = 2.2;
    ctx.beginPath();
    hctx.beginPath();
    ctx.moveTo(cx, cy);
    hctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rand() - 0.5) * 44;
      cy += (rand() - 0.5) * 32;
      ctx.lineTo(cx, cy);
      hctx.lineTo(cx, cy);
    }
    ctx.stroke();
    hctx.stroke();
  }

  // Subtle lichen & moss patches clinging to stone pores
  ctx.fillStyle = mossHex;
  ctx.globalAlpha = 0.24;
  for (let i = 0; i < 18; i++) {
    const mx = rand() * size;
    const my = rand() * size * 0.65;
    ctx.beginPath();
    ctx.ellipse(mx, my, 8 + rand() * 16, 5 + rand() * 10, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Slightly shinier mineral flecks in roughnessMap
  for (let i = 0; i < 120; i++) {
    rctx.fillStyle = 'rgba(110, 110, 110, 0.55)';
    rctx.fillRect(rand() * size, rand() * size, 3 + rand() * 5, 2 + rand() * 4);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const normalMap = heightCanvasToNormalMap(heightCanvas, 2.8, maxAnisotropy);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, normalMap, roughnessMap };
}

export function createRockBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const [b, bctx] = makeCanvas(size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 180; i++) {
    const x = (i * 41) % size;
    const y = (i * 73) % size;
    const r = 4 + (i % 7) * 2;
    bctx.fillStyle = i % 2 === 0 ? 'rgba(220,220,220,0.28)' : 'rgba(30,30,30,0.3)';
    bctx.beginPath();
    bctx.arc(x, y, r, 0, Math.PI * 2);
    bctx.fill();
  }
  const tex = new THREE.CanvasTexture(b);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(8, 12, 8, 0.65)');
  grad.addColorStop(0.6, 'rgba(8, 12, 8, 0.28)');
  grad.addColorStop(1, 'rgba(8, 12, 8, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
