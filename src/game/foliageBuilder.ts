import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { AmbientProfile } from './types';

export interface BiomeFoliageMix {
  palmRatio: number; // 0..1 fraction of trees that are curved prehistoric palms vs ancient redwoods
  windStrength: number; // Lateral breeze sway amplitude in meters
  windSpeed: number; // Wind oscillation frequency multiplier
  fernDensity: number; // Relative density multiplier for arching trailside ferns
  canopyLeafTintShift: number; // Subtle warm/cool tint variance
}

/**
 * Pure biome foliage configuration used both by the 3D world builder and unit tests.
 */
export function getBiomeFoliageMix(profile: AmbientProfile): BiomeFoliageMix {
  switch (profile) {
    case 'sunlitJungle':
      return { palmRatio: 0.54, windStrength: 0.22, windSpeed: 1.15, fernDensity: 1.0, canopyLeafTintShift: 0.06 };
    case 'deepForest':
      return { palmRatio: 0.28, windStrength: 0.34, windSpeed: 1.55, fernDensity: 1.15, canopyLeafTintShift: 0.05 };
    case 'waterfallGorge':
      return { palmRatio: 0.62, windStrength: 0.26, windSpeed: 1.3, fernDensity: 1.1, canopyLeafTintShift: 0.07 };
    case 'swampGeysers':
      return { palmRatio: 0.42, windStrength: 0.18, windSpeed: 0.95, fernDensity: 0.95, canopyLeafTintShift: 0.08 };
    case 'sunsetCanyon':
      return { palmRatio: 0.72, windStrength: 0.42, windSpeed: 1.85, fernDensity: 0.55, canopyLeafTintShift: 0.09 };
    case 'glowingForest':
      return { palmRatio: 0.45, windStrength: 0.2, windSpeed: 1.05, fernDensity: 1.2, canopyLeafTintShift: 0.1 };
    case 'canopyBridge':
      return { palmRatio: 0.3, windStrength: 0.5, windSpeed: 2.1, fernDensity: 0.75, canopyLeafTintShift: 0.06 };
    case 'crystalCavern':
      return { palmRatio: 0.15, windStrength: 0.1, windSpeed: 0.75, fernDensity: 0.65, canopyLeafTintShift: 0.08 };
    case 'volcanicAsh':
      return { palmRatio: 0.22, windStrength: 0.38, windSpeed: 1.7, fernDensity: 0.4, canopyLeafTintShift: 0.05 };
    case 'calderaSummit':
      return { palmRatio: 0.18, windStrength: 0.48, windSpeed: 2.0, fernDensity: 0.35, canopyLeafTintShift: 0.05 };
    case 'glacierTundra':
      return { palmRatio: 0.06, windStrength: 0.44, windSpeed: 2.2, fernDensity: 0.3, canopyLeafTintShift: 0.07 };
    case 'stormCoast':
      return { palmRatio: 0.58, windStrength: 0.58, windSpeed: 2.5, fernDensity: 0.9, canopyLeafTintShift: 0.06 };
    case 'ancientRuins':
      return { palmRatio: 0.48, windStrength: 0.24, windSpeed: 1.2, fernDensity: 1.05, canopyLeafTintShift: 0.08 };
    case 'fossilAbyss':
      return { palmRatio: 0.12, windStrength: 0.16, windSpeed: 0.9, fernDensity: 0.6, canopyLeafTintShift: 0.1 };
    case 'meteorCrater':
      return { palmRatio: 0.1, windStrength: 0.52, windSpeed: 2.3, fernDensity: 0.25, canopyLeafTintShift: 0.09 };
  }
}

/**
 * Ensures a geometry is non-indexed and carries position, normal, uv, and vertex color
 * so multiple organic sub-parts merge cleanly with mergeGeometries().
 */
function prepareForMerge(
  geo: THREE.BufferGeometry,
  colorBottom: THREE.Color,
  colorTop: THREE.Color,
  yMin: number,
  yMax: number
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.attributes.normal) {
    g.computeVertexNormals();
  }
  const pos = g.attributes.position;
  if (!g.attributes.uv) {
    const uvs = new Float32Array(pos.count * 2);
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const span = Math.max(0.001, yMax - yMin);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, (y - yMin) / span));
    c.copy(colorBottom).lerp(colorTop, t);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

/**
 * Creates a single gracefully arching frond blade (for palm crowns or ground ferns)
 * with a V-shaped midrib cross-section, serrated taper, and natural downward droop.
 */
function createArchedFrondBlade(
  length: number,
  maxWidth: number,
  archHeight: number,
  droopEnd: number,
  segments: number,
  serrationAmp: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // 3 vertices per cross-section: left edge, raised center midrib, right edge
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const z = t * length;
    // Parabolic arch up, then graceful droop toward tip
    const y = Math.sin(t * Math.PI * 0.88) * archHeight - t * t * droopEnd;
    // Leaf blade envelope: narrow stem -> full body -> pointed tip, plus subtle leaflet serration
    const envelope = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const serration =
      serrationAmp > 0 && i > 0 && i < segments
        ? 1 - serrationAmp * ((i % 2) * 0.55)
        : 1;
    const halfW = Math.max(0.015, maxWidth * 0.5 * envelope * serration);
    const ridgeLift = halfW * 0.22;

    // Left edge (slightly drooping wings)
    positions.push(-halfW, y - ridgeLift * 0.6, z);
    uvs.push(0, t);
    // Center midrib
    positions.push(0, y + ridgeLift, z);
    uvs.push(0.5, t);
    // Right edge
    positions.push(halfW, y - ridgeLift * 0.6, z);
    uvs.push(1, t);
  }

  for (let i = 0; i < segments; i++) {
    const row = i * 3;
    const next = (i + 1) * 3;
    // Left half quad
    indices.push(row + 0, next + 0, next + 1);
    indices.push(row + 0, next + 1, row + 1);
    // Right half quad
    indices.push(row + 1, next + 1, next + 2);
    indices.push(row + 1, next + 2, row + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved prehistoric palm trunk with flared root buttress and subtle ringed bark profile.
 * Grounded cleanly at y = 0.
 */
export function createCurvedPalmTrunkGeometry(): THREE.BufferGeometry {
  const height = 7.4;
  const segsY = 12;
  const radialSegs = 8;
  const geo = new THREE.CylinderGeometry(0.24, 0.54, height, radialSegs, segsY, false);
  geo.translate(0, height * 0.5, 0);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, y / height));

    // Flared root base + subtle palm growth-ring undulations
    const rootFlare = 1 + Math.pow(1 - t, 4) * 0.65;
    const ringWave = 1 + Math.sin(t * Math.PI * 12) * 0.045;
    const bendX = Math.sin(t * Math.PI * 0.72) * 0.72;
    const bendZ = Math.pow(t, 1.6) * 0.35;

    pos.setXYZ(i, x * rootFlare * ringWave + bendX, y, z * rootFlare * ringWave + bendZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Crown of 9 gracefully arching prehistoric palm fronds + inner upright fronds,
 * positioned at the curved trunk apex with vertex AO (darker stem, brighter sunlit tips).
 */
export function createPalmCrownGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const apexX = Math.sin(Math.PI * 0.72) * 0.72;
  const apexY = 7.25;
  const apexZ = 0.35;

  const darkStem = new THREE.Color('#6a8a5e');
  const brightTip = new THREE.Color('#ffffff');

  // 7 wide outer arching fronds
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2 + (i % 2) * 0.14;
    const frond = createArchedFrondBlade(3.75, 1.18, 1.05, 1.45, 7, 0.26);
    frond.rotateX(-0.18 + (i % 2) * 0.08);
    frond.rotateY(angle);
    frond.translate(apexX, apexY, apexZ);
    parts.push(prepareForMerge(frond, darkStem, brightTip, apexY - 1.2, apexY + 1.5));
    frond.dispose();
  }

  // 4 steeper upper inner crown fronds for lush volumetric silhouette
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + 0.45;
    const frond = createArchedFrondBlade(2.55, 0.92, 1.35, 0.55, 6, 0.22);
    frond.rotateX(-0.55);
    frond.rotateY(angle);
    frond.translate(apexX, apexY + 0.15, apexZ);
    parts.push(prepareForMerge(frond, darkStem, brightTip, apexY, apexY + 2.2));
    frond.dispose();
  }

  const merged = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Massive ancient Jurassic Redwood / Araucaria trunk with fluted buttress roots
 * and upper structural boughs. Grounded cleanly at y = 0.
 */
export function createRedwoodTrunkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const height = 8.4;
  const trunk = new THREE.CylinderGeometry(0.36, 0.76, height, 9, 10, false);
  trunk.translate(0, height * 0.5, 0);

  const pos = trunk.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, y / height));
    const angle = Math.atan2(z, x);
    // Organic root buttress ribs near the base
    const buttress = 1 + Math.pow(1 - t, 3.2) * (0.42 + Math.cos(angle * 4) * 0.24);
    const swayX = Math.sin(t * Math.PI) * 0.18;
    pos.setXYZ(i, x * buttress + swayX, y, z * buttress);
  }
  trunk.computeVertexNormals();
  const baseCol = new THREE.Color('#8a8076');
  const topCol = new THREE.Color('#ffffff');
  parts.push(prepareForMerge(trunk, baseCol, topCol, 0, height));
  trunk.dispose();

  // 3 thick upper boughs supporting the layered organic canopy
  const boughConfigs = [
    { y: 5.5, angle: 0.4, tilt: 0.95, len: 2.3 },
    { y: 6.3, angle: 2.5, tilt: 0.9, len: 2.1 },
    { y: 7.0, angle: 4.5, tilt: 0.85, len: 1.9 },
  ];
  for (const b of boughConfigs) {
    const limb = new THREE.CylinderGeometry(0.11, 0.22, b.len, 6, 2);
    limb.translate(0, b.len * 0.5, 0);
    limb.rotateZ(b.tilt);
    limb.rotateY(b.angle);
    limb.translate(0, b.y, 0);
    parts.push(prepareForMerge(limb, baseCol, topCol, 4.5, 8.5));
    limb.dispose();
  }

  const merged = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Multi-tiered organic prehistoric canopy cluster (replaces rigid geometric cones)
 * with sculpted uneven foliage lobes and baked vertical ambient occlusion (vertex colors).
 */
export function createOrganicCanopyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const shadowUnder = new THREE.Color('#667b64');
  const sunlitCrown = new THREE.Color('#ffffff');

  const lobes = [
    // Wide lower bough pads
    { x: 1.55, y: 6.3, z: 0.65, sx: 2.35, sy: 1.05, sz: 2.15, seed: 1.1 },
    { x: -1.45, y: 6.7, z: 0.95, sx: 2.25, sy: 1.0, sz: 2.05, seed: 2.3 },
    { x: -0.2, y: 6.5, z: -1.6, sx: 2.3, sy: 1.02, sz: 2.1, seed: 3.7 },
    // Mid dense crown
    { x: 0.7, y: 7.9, z: -0.45, sx: 2.55, sy: 1.25, sz: 2.35, seed: 4.9 },
    { x: -0.85, y: 8.2, z: 0.45, sx: 2.25, sy: 1.18, sz: 2.15, seed: 6.2 },
    // Sunlit upper dome
    { x: 0.1, y: 9.45, z: 0.05, sx: 2.05, sy: 1.22, sz: 1.95, seed: 7.5 },
  ];

  for (const l of lobes) {
    const lobe = new THREE.IcosahedronGeometry(1.0, 1);
    const pos = lobe.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      // Organic billowy displacement (flatter underside, billowy sunlit top)
      const ripple =
        1 +
        Math.sin(vx * 3.1 + l.seed) * 0.14 +
        Math.cos(vz * 2.9 - l.seed * 0.7) * 0.14 +
        Math.sin((vx + vz) * 2.3 + vy * 2.1) * 0.08;
      const flatBottom = vy < 0 ? 0.68 : 1.08;
      pos.setXYZ(i, vx * l.sx * ripple, vy * l.sy * flatBottom * ripple, vz * l.sz * ripple);
    }
    lobe.translate(l.x, l.y, l.z);
    lobe.computeVertexNormals();
    parts.push(prepareForMerge(lobe, shadowUnder, sunlitCrown, 5.4, 10.6));
    lobe.dispose();
  }

  const merged = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Lush 8-frond arching prehistoric ground fern rosette with curved leaflet silhouettes
 * and deep-center-to-sunlit-tip shading. Grounded cleanly at y = 0.
 */
export function createCurvedFernGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const innerDark = new THREE.Color('#5a7a52');
  const tipBright = new THREE.Color('#ffffff');

  // 5 outer broad arching fronds
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const frond = createArchedFrondBlade(1.85, 0.72, 0.72, 0.42, 6, 0.34);
    frond.rotateX(-0.22);
    frond.rotateY(angle);
    frond.translate(0, 0.04, 0);
    parts.push(prepareForMerge(frond, innerDark, tipBright, 0.0, 1.05));
    frond.dispose();
  }

  // 3 taller inner young fronds rising from the rosette core
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + 0.55;
    const frond = createArchedFrondBlade(1.32, 0.54, 0.92, 0.18, 5, 0.28);
    frond.rotateX(-0.56);
    frond.rotateY(angle);
    frond.translate(0, 0.06, 0);
    parts.push(prepareForMerge(frond, innerDark, tipBright, 0.0, 1.25));
    frond.dispose();
  }

  const merged = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Attaches GPU vertex wind sway to a MeshStandardMaterial via onBeforeCompile
 * while preserving full PBR lighting, shadows, and InstancedMesh world phase!
 */
export function applyFoliageWindSway(
  material: THREE.MeshStandardMaterial,
  timeUniform: { value: number },
  windStrength: number,
  windSpeed: number,
  baseHeight = 0.0
): void {
  material.customProgramCacheKey = () =>
    `jurassic_wind_${windStrength.toFixed(2)}_${windSpeed.toFixed(2)}_${baseHeight.toFixed(1)}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = timeUniform;
    shader.uniforms.uWindStrength = { value: windStrength };
    shader.uniforms.uWindSpeed = { value: windSpeed };
    shader.uniforms.uWindBaseY = { value: baseHeight };

    shader.vertexShader =
      `uniform float uWindTime;\nuniform float uWindStrength;\nuniform float uWindSpeed;\nuniform float uWindBaseY;\n` +
      shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float jHeightMask = clamp((transformed.y - uWindBaseY) / 4.5, 0.0, 1.8);
      vec3 jInstOrigin = vec3(0.0);
      #ifdef USE_INSTANCING
        jInstOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      #endif
      float jPhase = jInstOrigin.x * 0.27 + jInstOrigin.z * 0.19 + transformed.x * 0.35;
      float jGust = sin(uWindTime * uWindSpeed + jPhase) * 0.72 + sin(uWindTime * uWindSpeed * 1.93 + jPhase * 1.6) * 0.28;
      float jCross = cos(uWindTime * uWindSpeed * 0.82 + jPhase * 1.15);
      transformed.x += jGust * uWindStrength * jHeightMask;
      transformed.z += jCross * uWindStrength * 0.45 * jHeightMask;`
    );
  };
  material.needsUpdate = true;
}
