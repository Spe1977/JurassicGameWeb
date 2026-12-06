import * as THREE from 'three';
import type { AmbientProfile } from './types';

export interface BiomeSurfaceConfig {
  wetness: number; // 0..1 controls damp trail sheen & puddle frequency
  flowSpeed: number; // Stream flow speed (m/s equivalent in UV space)
  foamIntensity: number; // 0..1 whitewater shoreline foam strength
  isLava: boolean; // Switches stream shader from water ripples to glowing magma crust
  waveAmplitude: number; // Subtle vertical water displacement amplitude
  puddleCount: number; // Number of glossy puddles baked into the trail roughness map
}

export function getBiomeSurfaceConfig(profile: AmbientProfile): BiomeSurfaceConfig {
  switch (profile) {
    case 'sunlitJungle':
      return { wetness: 0.28, flowSpeed: 0.42, foamIntensity: 0.55, isLava: false, waveAmplitude: 0.05, puddleCount: 5 };
    case 'deepForest':
      return { wetness: 0.85, flowSpeed: 0.55, foamIntensity: 0.65, isLava: false, waveAmplitude: 0.07, puddleCount: 16 };
    case 'waterfallGorge':
      return { wetness: 0.78, flowSpeed: 0.92, foamIntensity: 0.95, isLava: false, waveAmplitude: 0.09, puddleCount: 14 };
    case 'swampGeysers':
      return { wetness: 0.72, flowSpeed: 0.24, foamIntensity: 0.35, isLava: false, waveAmplitude: 0.04, puddleCount: 15 };
    case 'sunsetCanyon':
      return { wetness: 0.12, flowSpeed: 0.36, foamIntensity: 0.45, isLava: false, waveAmplitude: 0.04, puddleCount: 2 };
    case 'glowingForest':
      return { wetness: 0.52, flowSpeed: 0.32, foamIntensity: 0.5, isLava: false, waveAmplitude: 0.05, puddleCount: 9 };
    case 'canopyBridge':
      return { wetness: 0.38, flowSpeed: 0.62, foamIntensity: 0.75, isLava: false, waveAmplitude: 0.06, puddleCount: 6 };
    case 'crystalCavern':
      return { wetness: 0.64, flowSpeed: 0.28, foamIntensity: 0.4, isLava: false, waveAmplitude: 0.04, puddleCount: 12 };
    case 'volcanicAsh':
      return { wetness: 0.1, flowSpeed: 0.18, foamIntensity: 0.0, isLava: true, waveAmplitude: 0.06, puddleCount: 0 };
    case 'calderaSummit':
      return { wetness: 0.08, flowSpeed: 0.24, foamIntensity: 0.0, isLava: true, waveAmplitude: 0.08, puddleCount: 0 };
    case 'glacierTundra':
      return { wetness: 0.9, flowSpeed: 0.38, foamIntensity: 0.72, isLava: false, waveAmplitude: 0.05, puddleCount: 18 };
    case 'stormCoast':
      return { wetness: 0.95, flowSpeed: 1.15, foamIntensity: 0.98, isLava: false, waveAmplitude: 0.12, puddleCount: 20 };
    case 'ancientRuins':
      return { wetness: 0.42, flowSpeed: 0.36, foamIntensity: 0.5, isLava: false, waveAmplitude: 0.05, puddleCount: 8 };
    case 'fossilAbyss':
      return { wetness: 0.68, flowSpeed: 0.22, foamIntensity: 0.35, isLava: false, waveAmplitude: 0.04, puddleCount: 12 };
    case 'meteorCrater':
      return { wetness: 0.12, flowSpeed: 0.3, foamIntensity: 0.0, isLava: true, waveAmplitude: 0.1, puddleCount: 0 };
  }
}

/**
 * Pure Sobel gradient normal conversion for heightmap -> tangent-space RGB normal map.
 * Returns normalized [nx, ny, nz] in [-1, 1] with nz > 0.
 */
export function computeSobelNormal(
  hL: number,
  hR: number,
  hD: number,
  hU: number,
  strength: number
): [number, number, number] {
  const dx = (hL - hR) * strength;
  const dy = (hD - hU) * strength;
  const dz = 1.0;
  const invLen = 1.0 / Math.hypot(dx, dy, dz);
  return [dx * invLen, dy * invLen, dz * invLen];
}

/**
 * Converts a grayscale height canvas into a true linear-space tangent NormalMap DataTexture.
 */
export function heightCanvasToNormalMap(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  maxAnisotropy: number
): THREE.DataTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const ctx = heightCanvas.getContext('2d')!;
  const src = ctx.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hL = sample(x - 1, y);
      const hR = sample(x + 1, y);
      const hD = sample(x, y - 1);
      const hU = sample(x, y + 1);
      const [nx, ny, nz] = computeSobelNormal(hL, hR, hD, hU, strength);
      const idx = (y * w + x) * 4;
      out[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Sculpted irregular embankment berm flanking the playable trail and sloping down into the river/lava stream.
 * Eliminates ruler-straight flat borders!
 */
export function createRiverbankGeometry(length: number, side: -1 | 1): THREE.BufferGeometry {
  const segZ = Math.max(24, Math.min(110, Math.round(length / 5)));
  const geo = new THREE.PlaneGeometry(6.8, length, 5, segZ);
  geo.rotateX(-Math.PI * 0.5);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); // [-3.4, +3.4]
    const z = pos.getZ(i);
    // Normalize across bank width: 0 = trail-side shoulder, 1 = water-side slope
    const u = side === 1 ? (x + 3.4) / 6.8 : (3.4 - x) / 6.8;
    const wiggle =
      Math.sin(z * 0.14 + side * 1.2) * 0.55 +
      Math.cos(z * 0.31 - side * 0.8) * 0.25;
    const ridgeY =
      Math.sin(u * Math.PI) * (0.28 + Math.max(0, Math.sin(z * 0.09 + side) * 0.16)) -
      u * 0.18;
    pos.setXYZ(i, x + wiggle * Math.sin(u * Math.PI), ridgeY, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Animated PBR Water / Molten Lava material extended via onBeforeCompile:
 * - Water: flowing ripples, shallow-to-deep color gradient, bright shoreline foam & sun glints
 * - Lava: viscous glowing magma veins breaking through dark basalt crust
 */
export function createAnimatedStreamMaterial(
  waterHex: string,
  accentHex: string,
  surface: BiomeSurfaceConfig,
  timeUniform: { value: number }
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: waterHex,
    emissive: surface.isLava ? accentHex : '#0a2d3a',
    emissiveIntensity: surface.isLava ? 0.85 : 0.12,
    roughness: surface.isLava ? 0.42 : 0.14,
    metalness: surface.isLava ? 0.08 : 0.26,
  });

  const shallowCol = new THREE.Color(waterHex).offsetHSL(0.02, 0.08, 0.18);
  const deepCol = new THREE.Color(waterHex).offsetHSL(-0.01, 0.05, -0.14);
  const foamCol = new THREE.Color(surface.isLava ? '#fde047' : '#e0f7ff');

  mat.customProgramCacheKey = () =>
    `jurassic_stream_${surface.isLava ? 'lava' : 'water'}_${surface.foamIntensity.toFixed(2)}`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uStreamTime = timeUniform;
    shader.uniforms.uFlowSpeed = { value: surface.flowSpeed };
    shader.uniforms.uWaveAmp = { value: surface.waveAmplitude };
    shader.uniforms.uFoamIntensity = { value: surface.foamIntensity };
    shader.uniforms.uIsLava = { value: surface.isLava ? 1.0 : 0.0 };
    shader.uniforms.uShallowCol = { value: shallowCol };
    shader.uniforms.uDeepCol = { value: deepCol };
    shader.uniforms.uFoamCol = { value: foamCol };

    shader.vertexShader =
      `uniform float uStreamTime;\nuniform float uFlowSpeed;\nuniform float uWaveAmp;\nvarying vec2 vStreamUv;\nvarying vec3 vStreamWorld;\n` +
      shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vStreamUv = uv;
      vec4 swp = modelMatrix * vec4(transformed, 1.0);
      float w1 = sin(swp.z * 0.45 + uStreamTime * (2.6 + uFlowSpeed * 2.0) + swp.x * 0.7);
      float w2 = cos(swp.x * 1.15 - uStreamTime * 1.9 + swp.z * 0.22);
      transformed.y += (w1 * 0.65 + w2 * 0.35) * uWaveAmp;
      vStreamWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
    );

    shader.fragmentShader =
      `uniform float uStreamTime;\nuniform float uFlowSpeed;\nuniform float uFoamIntensity;\nuniform float uIsLava;\nuniform vec3 uShallowCol;\nuniform vec3 uDeepCol;\nuniform vec3 uFoamCol;\nvarying vec2 vStreamUv;\nvarying vec3 vStreamWorld;\n` +
      shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float edgeDist = abs(vStreamUv.x - 0.5) * 2.0; // 0 center -> 1 shore
      float flowZ = vStreamWorld.z * 0.28 + uStreamTime * (uFlowSpeed * 2.4);
      float rippleA = sin(vStreamWorld.x * 1.9 + flowZ * 2.2) * cos(flowZ * 1.35 - vStreamWorld.x * 0.85);
      float rippleB = sin(vStreamWorld.x * 3.7 - flowZ * 3.1) * 0.5 + 0.5;

      if (uIsLava > 0.5) {
        // Cooling basalt crust with glowing molten magma rivers
        float crack = smoothstep(0.18, 0.72, rippleA * 0.5 + 0.5 + rippleB * 0.25);
        vec3 crust = vec3(0.14, 0.06, 0.05);
        vec3 magma = mix(vec3(0.95, 0.26, 0.04), uFoamCol, crack * crack);
        diffuseColor.rgb = mix(crust, magma, smoothstep(0.28, 0.82, crack));
      } else {
        // Shallow-to-deep natural water color + caustic sun shimmer + shoreline whitewater foam
        vec3 waterTone = mix(uDeepCol, uShallowCol, smoothstep(0.22, 0.92, edgeDist));
        float glint = pow(clamp(rippleA * 0.5 + 0.5, 0.0, 1.0), 5.0) * 0.34;
        float shoreWave = edgeDist + rippleA * 0.08 + (rippleB - 0.5) * 0.06;
        float foam = smoothstep(0.76, 0.95, shoreWave) * uFoamIntensity;
        float midFoam = smoothstep(0.86, 0.98, rippleB * (1.0 - edgeDist * 0.4)) * uFoamIntensity * 0.28;
        diffuseColor.rgb = mix(waterTone + vec3(glint * 0.85, glint * 0.95, glint), uFoamCol, clamp(foam + midFoam, 0.0, 0.85));
      }`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      if (uIsLava > 0.5) {
        float lFlow = vStreamWorld.z * 0.28 + uStreamTime * (uFlowSpeed * 2.4);
        float lVein = smoothstep(0.25, 0.85, sin(vStreamWorld.x * 1.9 + lFlow * 2.2) * 0.5 + 0.5);
        totalEmissiveRadiance *= (0.35 + lVein * 1.45);
      }`
    );
  };
  mat.needsUpdate = true;
  return mat;
}

/**
 * Generates a sculpted, stratified prehistoric boulder geometry with sedimentary shelves,
 * fractured rock facets, optional grounded underside, and baked vertex AO colors.
 * Replaces smooth generic spheres/dodecahedra with realistic geological silhouettes.
 */
export function createSculptedBoulderGeometry(
  radius = 1.0,
  seed = 17,
  flattenBase = true
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const p1 = seed * 1.37;
  const p2 = seed * 2.91;
  const p3 = seed * 0.73;

  for (let i = 0; i < pos.count; i++) {
    const ox = pos.getX(i);
    const oy = pos.getY(i);
    const oz = pos.getZ(i);
    const len = Math.hypot(ox, oy, oz) || 1;
    const nx = ox / len;
    const ny = oy / len;
    const nz = oz / len;

    // Multi-frequency angular ridge + sedimentary horizontal strata bands
    const ridgeA = Math.abs(Math.sin(nx * 2.7 + p1) * Math.cos(nz * 2.4 - p2));
    const ridgeB = Math.sin(nx * 5.2 - ny * 3.8 + p3) * Math.cos(nz * 4.9 + p1);
    const strata = Math.sin(ny * 7.5 + p2) * 0.055;
    const disp = 0.84 + ridgeA * 0.24 + ridgeB * 0.08 + strata;

    let vx = ox * disp;
    let vy = oy * disp;
    let vz = oz * disp;

    // Subtle angular facet flattening on the underside so stationary boulders sit naturally in soil
    if (flattenBase && vy < -radius * 0.56) {
      vy = -radius * 0.56 + (vy + radius * 0.56) * 0.25;
    }

    pos.setXYZ(i, vx, vy, vz);

    // Baked vertex AO: darker in crevices & lower ground contact, brighter on upper sunlit crests
    const heightAo = THREE.MathUtils.clamp((ny + 1) * 0.5, 0, 1);
    const cavityAo = THREE.MathUtils.clamp((disp - 0.72) / 0.42, 0, 1);
    const shade = 0.56 + heightAo * 0.26 + cavityAo * 0.22;
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade * 0.99;
    colors[i * 3 + 2] = shade * 0.96;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}
